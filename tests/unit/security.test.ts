import { describe, expect, it } from 'vitest';
import { CreateOrderInputSchema, LoginInputSchema } from '@/domain/schemas';
import { createInitialSwarmState } from '@/domain/seedData';
import { escapeCsvCell, exportAuditLogToCsv } from '@/services/auditService';
import {
  authenticateCredentials,
  checkLoginRateLimit,
  checkWriteRateLimit,
  recordFailedLogin,
  resetLoginAttempts,
  signSessionToken,
  verifyCsrfPair,
  verifySessionToken,
} from '@/services/authService';
import { buildDeterministicBriefing, generateSwarmBriefing } from '@/services/llmService';
import { logEvent, redactObject } from '@/services/logger';
import {
  checkLoginRateLimitDistributed,
  checkWriteRateLimitDistributed,
} from '@/services/rateLimitService';
import {
  deriveDeterministicBaselineState,
  getStateRepository,
  InMemorySwarmRepository,
  UpstashSwarmRepository,
} from '@/services/stateRepository';
import { getSwarmState, resetSwarmState, updateSwarmWeather } from '@/services/swarmStore';
import { fetchTelanganaWeather } from '@/services/weatherService';

describe('Security, Validation & Fallbacks', () => {
  it('rejects unknown fields and empty order items in Zod schemas', () => {
    const unknownField = LoginInputSchema.safeParse({
      email: 'coordinator@setuswarm.in',
      password: 'MonsoonBridge#2026',
      isAdmin: true,
    });
    expect(unknownField.success).toBe(false);

    const emptyOrder = CreateOrderInputSchema.safeParse({
      campId: 'camp-chaderghat',
      items: { water: 0 },
    });
    expect(emptyOrder.success).toBe(false);
  });

  it('authenticates bcrypt demo accounts and detects tampered session tokens', () => {
    const auth = authenticateCredentials('coordinator@setuswarm.in', 'MonsoonBridge#2026');
    expect(auth.ok).toBe(true);
    if (!auth.ok) return;

    const token = signSessionToken(auth.value);
    expect(verifySessionToken(token)?.email).toBe('coordinator@setuswarm.in');
    expect(verifySessionToken(`${token}tamper`)).toBeNull();
  });

  it('enforces login brute-force lockout and write rate limits', () => {
    const key = '127.0.0.1:test@setuswarm.in';
    resetLoginAttempts(key);
    for (let i = 0; i < 5; i += 1) {
      recordFailedLogin(key, 1000);
    }
    const locked = checkLoginRateLimit(key, 2000);
    expect(locked.ok).toBe(false);
    resetLoginAttempts(key);

    const writeKey = 'write-test';
    for (let i = 0; i < 60; i += 1) {
      expect(checkWriteRateLimit(writeKey, 5000).ok).toBe(true);
    }
    expect(checkWriteRateLimit(writeKey, 5000).ok).toBe(false);
  });

  it('verifies CSRF tokens with constant-time comparison', () => {
    expect(verifyCsrfPair('abc123', 'abc123')).toBe(true);
    expect(verifyCsrfPair('abc123', 'xyz789')).toBe(false);
    expect(verifyCsrfPair(undefined, 'abc123')).toBe(false);
  });

  it('neutralizes CSV formula injection and redacts secrets in logs', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    const csv = exportAuditLogToCsv([]);
    expect(csv).toContain('prevHash,hash');

    const redacted = redactObject({
      password: 'secret-value',
      email: 'coordinator@setuswarm.in',
      nested: { token: 'abc' },
      tick: 3,
    });
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.email).toBe('co***@setuswarm.in');
    expect((redacted.nested as Record<string, unknown>).token).toBe('[REDACTED]');

    const origEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    logEvent('info', 'test_info', { token: 'x' });
    logEvent('warn', 'test_warn', { secret: 'y' });
    logEvent('error', 'test_error', { apiKey: 'z' });
    (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
  });

  it('operates with zero API keys using offline weather & deterministic briefing fallbacks', async () => {
    const state = createInitialSwarmState();
    const weather = await fetchTelanganaWeather();
    expect(weather.length).toBe(6);

    const origEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const mockFetch = async (): Promise<Response> =>
      new Response(
        JSON.stringify({ current: { rain: 42, wind_speed_10m: 38 } }),
        { status: 200 },
      );
    const liveWeather = await fetchTelanganaWeather(mockFetch as typeof fetch, state.weather);
    expect(liveWeather[0]?.source).toBe('open-meteo');

    const failingFetch = async (): Promise<Response> => new Response('err', { status: 500 });
    const fallbackWeather = await fetchTelanganaWeather(failingFetch as typeof fetch, state.weather);
    expect(fallbackWeather[0]?.source).toBe('offline-fixture');
    (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;

    const briefing = await generateSwarmBriefing(state);
    expect(briefing.source).toBe('deterministic-fallback');
    expect(buildDeterministicBriefing(state, '<b>Khammam</b>').summary).not.toContain('<b>');

    process.env.GEMINI_API_KEY = 'demo-key-for-mock';
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Khammam needs immediate water and food dispatch.',
                      topActions: ['Dispatch GARUDA-01 via NH-65 corridor'],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      )) as typeof fetch;
    const geminiOut = await generateSwarmBriefing(state, 'Khammam');
    expect(geminiOut.source).toBe('gemini');

    globalThis.fetch = (async () => new Response('fail', { status: 500 })) as typeof fetch;
    const geminiFallback = await generateSwarmBriefing(state);
    expect(geminiFallback.source).toBe('deterministic-fallback');

    globalThis.fetch = origFetch;
    delete process.env.GEMINI_API_KEY;
    (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
  });

  it('derives deterministic baseline state and persists via repository interface', async () => {
    const repo = getStateRepository();
    expect(repo).toBeInstanceOf(InMemorySwarmRepository);
    await repo.reset();

    const loaded = await getSwarmState();
    expect(loaded.tick).toBeGreaterThanOrEqual(0);

    const updated = await updateSwarmWeather(loaded.weather);
    expect(updated.weather.length).toBe(6);

    const origEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const baseA = deriveDeterministicBaselineState(Date.parse('2026-07-15T06:12:00.000Z'));
    const baseB = deriveDeterministicBaselineState(Date.parse('2026-07-15T06:12:00.000Z'));
    expect(baseA).toEqual(baseB);
    expect(baseA.tick).toBeGreaterThanOrEqual(1);
    (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;

    await resetSwarmState();
    expect((await checkLoginRateLimitDistributed('dist-login-key')).ok).toBe(true);
    expect((await checkWriteRateLimitDistributed('dist-write-key')).ok).toBe(true);

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const bodyStr = typeof init?.body === 'string' ? init.body.toLowerCase() : '';
      if (bodyStr.includes('eval')) {
        return new Response(
          JSON.stringify(
            String(input).includes('/pipeline')
              ? [{ result: [1, 5, 60000] }]
              : { result: [1, 5, 60000] },
          ),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify(String(input).includes('/pipeline') ? [{ result: null }] : { result: null }),
        { status: 200 },
      );
    }) as typeof fetch;
    const upstashRepo = new UpstashSwarmRepository('https://example.upstash.io', 'token');
    expect(await upstashRepo.loadState()).toBeNull();
    await upstashRepo.saveState(loaded);
    expect(await upstashRepo.getIdempotentOrder('k')).toBeNull();
    await upstashRepo.setIdempotentOrder('k', loaded.orders[0]!);
    await upstashRepo.reset();

    process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'token';
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(getStateRepository()).toBeInstanceOf(UpstashSwarmRepository);
    expect((await checkLoginRateLimitDistributed('upstash-login')).ok).toBe(true);
    expect((await checkWriteRateLimitDistributed('upstash-write')).ok).toBe(true);
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;

    globalThis.fetch = origFetch;
  });
});
