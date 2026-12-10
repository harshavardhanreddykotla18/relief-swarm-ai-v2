import { describe, expect, it } from 'vitest';
import { verifyAuditChain } from '@/agents/bus';
import { runSwarmTick } from '@/agents/orchestrator';
import { createInitialSwarmState } from '@/domain/seedData';

describe('Orchestrator End-to-End Integration', () => {
  it('runs deterministic ticks from weather spike to dispatch and verifiable audit chain', () => {
    const initialA = createInitialSwarmState(12345);
    const initialB = createInitialSwarmState(12345);

    const tick1A = runSwarmTick(initialA, { spikeDistrictId: 'hyd-central' });
    const tick1B = runSwarmTick(initialB, { spikeDistrictId: 'hyd-central' });

    expect(tick1A).toEqual(tick1B);
    expect(tick1A.tick).toBe(1);
    expect(tick1A.auditLog.length).toBeGreaterThanOrEqual(7);
    expect(verifyAuditChain(tick1A.auditLog)).toBe(true);

    const dispatched = tick1A.orders.filter((o) => o.status === 'dispatched');
    expect(dispatched.length).toBeGreaterThanOrEqual(1);
    for (const order of dispatched) {
      expect(order.route?.isSafe).toBe(true);
    }

    const tick2 = runSwarmTick(tick1A);
    expect(tick2.tick).toBe(2);
    expect(verifyAuditChain(tick2.auditLog)).toBe(true);
  });
});
