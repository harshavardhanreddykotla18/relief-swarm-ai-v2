import { beforeEach, describe, expect, it } from 'vitest';
import { GET as getAudit } from '@/app/api/audit/route';
import { POST as postBriefing } from '@/app/api/briefing/route';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getOrders, POST as postOrder } from '@/app/api/orders/route';
import { POST as postRoutePlan } from '@/app/api/routes/plan/route';
import { POST as postTick } from '@/app/api/swarm/tick/route';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '@/config/constants';
import { signSessionToken } from '@/services/authService';
import { resetSwarmState } from '@/services/swarmStore';

function makeAuthHeaders(role: 'coordinator' | 'driver' | 'viewer', csrf = 'csrf-test-token'): Headers {
  const token = signSessionToken({
    id: `usr-${role}`,
    email: `${role}@setuswarm.in`,
    name: role,
    role,
  });
  return new Headers({
    'Content-Type': 'application/json',
    Cookie: `${SESSION_COOKIE_NAME}=${token}; ${CSRF_COOKIE_NAME}=${csrf}`,
    'x-csrf-token': csrf,
  });
}

describe('API Route Security & Integration', () => {
  beforeEach(async () => {
    await resetSwarmState(20260715);
  });

  it('GET /api/health returns 200 ok', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const json = (await res.json()) as { status: string };
    expect(json.status).toBe('ok');
  });

  it('POST /api/orders enforces auth, RBAC, CSRF, payload bounds, and idempotency', async () => {
    const unauth = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        body: JSON.stringify({ campId: 'camp-chaderghat', items: { water: 10 } }),
      }),
    );
    expect(unauth.status).toBe(401);

    const viewerDenied = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: makeAuthHeaders('viewer'),
        body: JSON.stringify({ campId: 'camp-chaderghat', items: { water: 10 } }),
      }),
    );
    expect(viewerDenied.status).toBe(403);

    const noCsrfHeaders = makeAuthHeaders('coordinator');
    noCsrfHeaders.delete('x-csrf-token');
    const csrfDenied = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: noCsrfHeaders,
        body: JSON.stringify({ campId: 'camp-chaderghat', items: { water: 10 } }),
      }),
    );
    expect(csrfDenied.status).toBe(403);

    const oversize = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: makeAuthHeaders('coordinator'),
        body: JSON.stringify({ campId: 'camp-chaderghat', padding: 'x'.repeat(20_000) }),
      }),
    );
    expect(oversize.status).toBe(413);

    const xssCamp = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: makeAuthHeaders('coordinator'),
        body: JSON.stringify({ campId: '<script>alert(1)</script>', items: { water: 10 } }),
      }),
    );
    expect(xssCamp.status).toBe(400);

    const malformedJson = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: makeAuthHeaders('coordinator'),
        body: '{bad-json',
      }),
    );
    expect(malformedJson.status).toBe(400);

    const idemHeaders = makeAuthHeaders('coordinator');
    idemHeaders.set('idempotency-key', 'key-123');
    const first = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: idemHeaders,
        body: JSON.stringify({ campId: 'camp-chaderghat', items: { water: 25 } }),
      }),
    );
    expect(first.status).toBe(201);

    const replay = await postOrder(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: idemHeaders,
        body: JSON.stringify({ campId: 'camp-chaderghat', items: { water: 25 } }),
      }),
    );
    expect(replay.status).toBe(200);
    const ordersList = await getOrders();
    expect(ordersList.status).toBe(200);
  });

  it('POST /api/swarm/tick restricts to coordinator and advances audit log', async () => {
    const driverDenied = await postTick(
      new Request('http://localhost/api/swarm/tick', {
        method: 'POST',
        headers: makeAuthHeaders('driver'),
        body: JSON.stringify({}),
      }),
    );
    expect(driverDenied.status).toBe(403);

    const okRes = await postTick(
      new Request('http://localhost/api/swarm/tick', {
        method: 'POST',
        headers: makeAuthHeaders('coordinator'),
        body: JSON.stringify({ simulateWeatherSpike: true }),
      }),
    );
    expect(okRes.status).toBe(200);

    const auditRes = await getAudit(new Request('http://localhost/api/audit'));
    const auditJson = (await auditRes.json()) as { chainValid: boolean; count: number };
    expect(auditJson.chainValid).toBe(true);
    expect(auditJson.count).toBeGreaterThan(0);

    const csvRes = await getAudit(new Request('http://localhost/api/audit?format=csv'));
    expect(csvRes.headers.get('content-type')).toContain('text/csv');
  });

  it('POST /api/routes/plan and /api/briefing validate inputs and return structured responses', async () => {
    const routeRes = await postRoutePlan(
      new Request('http://localhost/api/routes/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originNodeId: 'wh-uppal',
          destinationNodeId: 'camp-chaderghat',
          avoidFlooded: true,
        }),
      }),
    );
    expect(routeRes.status).toBe(200);

    const briefRes = await postBriefing(
      new Request('http://localhost/api/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusDistrict: 'Khammam' }),
      }),
    );
    expect(briefRes.status).toBe(200);
  });
});
