import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import {
  LOGIN_RATE_LIMIT_MAX,
  WRITE_RATE_LIMIT_MAX,
} from '@/config/constants';
import { err, ok, type Result } from '@/domain/result';
import { checkLoginRateLimit, checkWriteRateLimit } from './authService';

let cachedLoginLimiter: Ratelimit | null = null;
let cachedWriteLimiter: Ratelimit | null = null;

function getUpstashRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token || process.env.NODE_ENV === 'test') {
    return null;
  }
  return new Redis({ url, token });
}

/**
 * Serverless-safe login rate limit check: uses Upstash Ratelimit when Redis env vars
 * are configured, falling back to the in-memory sliding window otherwise.
 */
export async function checkLoginRateLimitDistributed(key: string): Promise<Result<void, string>> {
  const localCheck = checkLoginRateLimit(key);
  if (!localCheck.ok) return localCheck;

  const redis = getUpstashRedis();
  if (!redis) return ok(undefined);

  if (!cachedLoginLimiter) {
    cachedLoginLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(LOGIN_RATE_LIMIT_MAX, '15 m'),
      prefix: 'setu_swarm:rl:login',
    });
  }

  const res = await cachedLoginLimiter.limit(key);
  if (!res.success) {
    return err('Too many login attempts. Please wait before trying again.');
  }
  return ok(undefined);
}

/**
 * Serverless-safe write rate limit check: uses Upstash Ratelimit when Redis env vars
 * are configured, falling back to the in-memory bucket otherwise.
 */
export async function checkWriteRateLimitDistributed(key: string): Promise<Result<void, string>> {
  const redis = getUpstashRedis();
  if (!redis) {
    return checkWriteRateLimit(key);
  }

  if (!cachedWriteLimiter) {
    cachedWriteLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(WRITE_RATE_LIMIT_MAX, '1 m'),
      prefix: 'setu_swarm:rl:write',
    });
  }

  const res = await cachedWriteLimiter.limit(key);
  if (!res.success) {
    return err('Rate limit exceeded for write operations. Please slow down.');
  }
  return ok(undefined);
}
