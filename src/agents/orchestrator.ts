import { createSeededRng } from '@/domain/rng';
import type { AgentHealth, AgentName, SwarmState } from '@/domain/types';
import { SwarmMessageBus } from './bus';
import { runDispatchAgent } from './dispatchAgent';
import { runFleetTrackerAgent } from './fleetTrackerAgent';
import { runOrderCoordinatorAgent } from './orderCoordinatorAgent';
import { runSupplyScoutAgent } from './supplyScoutAgent';
import { runWeatherSentinelAgent } from './weatherSentinelAgent';

export interface OrchestratorTickOptions {
  readonly spikeDistrictId?: string;
  readonly seedOverride?: number;
  readonly timestamp?: string;
}

/**
 * Deterministic swarm orchestrator: runs one coordinated tick across all 7
 * specialised agents via the Zod-validated SwarmMessageBus and updates the
 * tamper-evident hash-chained audit log.
 */
export function runSwarmTick(
  currentState: SwarmState,
  options: OrchestratorTickOptions = {},
): SwarmState {
  const nextTick = currentState.tick + 1;
  const effectiveSeed = (options.seedOverride ?? currentState.seed) + nextTick;
  const rng = createSeededRng(effectiveSeed);
  const timestamp =
    options.timestamp ??
    new Date(Date.parse(currentState.lastUpdated) + 5 * 60 * 1000).toISOString();

  const bus = new SwarmMessageBus(currentState.auditLog);

  const weatherOut = runWeatherSentinelAgent({
    bus,
    tick: nextTick,
    weather: currentState.weather,
    rng,
    timestamp,
    spikeDistrictId: options.spikeDistrictId,
  });

  const fleetOut = runFleetTrackerAgent({
    bus,
    tick: nextTick,
    vehicles: currentState.vehicles,
    orders: currentState.orders,
    roadNodes: currentState.roadNodes,
    rng,
    timestamp,
  });

  const supplyOut = runSupplyScoutAgent({
    bus,
    tick: nextTick,
    warehouses: currentState.warehouses,
    timestamp,
  });

  const prioritisedOrders = runOrderCoordinatorAgent({
    bus,
    tick: nextTick,
    orders: currentState.orders,
    camps: currentState.camps,
    timestamp,
  });

  const dispatchOut = runDispatchAgent({
    bus,
    tick: nextTick,
    orders: prioritisedOrders,
    vehicles: fleetOut.updatedVehicles,
    warehouses: currentState.warehouses,
    camps: currentState.camps,
    nodes: currentState.roadNodes,
    edges: currentState.roadEdges,
    weather: weatherOut.updatedWeather,
    deliveredOrderIds: fleetOut.deliveredOrderIds,
    timestamp,
  });

  bus.publish({
    id: `msg-orch-${nextTick}`,
    tick: nextTick,
    from: 'orchestrator',
    to: 'broadcast',
    topic: 'TICK_COMPLETE',
    payload: {
      tick: nextTick,
      dispatched: dispatchOut.dispatchedCount,
      shortages: supplyOut.shortages.length,
    },
    timestamp,
  });

  bus.recordDecision({
    tick: nextTick,
    agent: 'orchestrator',
    inputs: { tick: nextTick, seed: effectiveSeed },
    decision: `Completed swarm tick #${nextTick}`,
    rationale: `Coordinated 7 agents (${dispatchOut.dispatchedCount} dispatched, ${fleetOut.deliveredOrderIds.length} delivered, ${supplyOut.shortages.length} stock warnings).`,
    timestamp,
  });

  const auditLog = bus.getAuditLog();
  const latestByAgent = new Map<AgentName, string>();
  for (const entry of auditLog) {
    latestByAgent.set(entry.agent, entry.decision);
  }

  const agentHealth: AgentHealth[] = currentState.agentHealth.map((health) => ({
    ...health,
    lastRunAt: timestamp,
    lastDecision: latestByAgent.get(health.agent) ?? health.lastDecision,
    messagesProcessed: health.messagesProcessed + 1,
  }));

  return {
    ...currentState,
    tick: nextTick,
    lastUpdated: timestamp,
    weather: weatherOut.updatedWeather,
    vehicles: dispatchOut.vehicles,
    warehouses: dispatchOut.warehouses,
    orders: dispatchOut.orders,
    auditLog,
    agentHealth,
  };
}
