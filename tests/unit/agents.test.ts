import { describe, expect, it } from 'vitest';
import { SwarmMessageBus, verifyAuditChain } from '@/agents/bus';
import { evaluateFleetTelemetry } from '@/agents/fleetTrackerAgent';
import { calculateTriageScore, coordinateReliefOrders } from '@/agents/orderCoordinatorAgent';
import { computeSafeRoute } from '@/agents/routePlannerAgent';
import { auditDispatchSafety } from '@/agents/safetyAuditorAgent';
import { evaluateWarehouseSupplies } from '@/agents/supplyScoutAgent';
import { evaluateWeatherConditions } from '@/agents/weatherSentinelAgent';
import { createSeededRng } from '@/domain/rng';
import { createInitialSwarmState, SEED_TIMESTAMP } from '@/domain/seedData';
import type { SafeRoute } from '@/domain/types';

describe('Agent Pure Logic', () => {
  it('WeatherSentinel produces deterministic risk updates and handles monsoon spikes', () => {
    const state = createInitialSwarmState(42);
    const out1 = evaluateWeatherConditions({
      weather: state.weather,
      rng: createSeededRng(42),
      timestamp: SEED_TIMESTAMP,
    });
    const out2 = evaluateWeatherConditions({
      weather: state.weather,
      rng: createSeededRng(42),
      timestamp: SEED_TIMESTAMP,
    });
    expect(out1).toEqual(out2);

    const spiked = evaluateWeatherConditions({
      weather: state.weather,
      rng: createSeededRng(42),
      timestamp: SEED_TIMESTAMP,
      spikeDistrictId: 'secunderabad',
    });
    const sec = spiked.updatedWeather.find((w) => w.districtId === 'secunderabad');
    expect(sec?.riskScore).toBeGreaterThan(70);
  });

  it('RoutePlanner avoids flooded causeways and falls back when requested', () => {
    const state = createInitialSwarmState();
    const safeRes = computeSafeRoute({
      originNodeId: 'wh-uppal',
      destinationNodeId: 'camp-chaderghat',
      nodes: state.roadNodes,
      edges: state.roadEdges,
      weather: state.weather,
      avoidFlooded: true,
    });
    expect(safeRes.ok).toBe(true);
    if (safeRes.ok) {
      expect(safeRes.value.isSafe).toBe(true);
      expect(safeRes.value.pathNodeIds).toContain('jct-lb-nagar');
      expect(safeRes.value.pathNodeIds).not.toContain('jct-musi-causeway');
    }

    const riskyRes = computeSafeRoute({
      originNodeId: 'wh-uppal',
      destinationNodeId: 'camp-chaderghat',
      nodes: state.roadNodes,
      edges: state.roadEdges,
      weather: state.weather,
      avoidFlooded: false,
    });
    expect(riskyRes.ok).toBe(true);

    const missingRes = computeSafeRoute({
      originNodeId: 'unknown-node',
      destinationNodeId: 'camp-chaderghat',
      nodes: state.roadNodes,
      edges: state.roadEdges,
      weather: state.weather,
    });
    expect(missingRes.ok).toBe(false);

    const sameNodeRes = computeSafeRoute({
      originNodeId: 'wh-uppal',
      destinationNodeId: 'wh-uppal',
      nodes: state.roadNodes,
      edges: state.roadEdges,
      weather: state.weather,
    });
    expect(sameNodeRes.ok).toBe(true);
    if (sameNodeRes.ok) {
      expect(sameNodeRes.value.totalDistanceKm).toBe(0);
    }
  });

  it('OrderCoordinator triages higher urgency, population, and vulnerability first', () => {
    const highScore = calculateTriageScore('critical', 3400, 0.94);
    const lowScore = calculateTriageScore('low', 640, 0.45);
    expect(highScore).toBeGreaterThan(lowScore);

    const state = createInitialSwarmState();
    const coordinated = coordinateReliefOrders({
      orders: state.orders,
      camps: state.camps,
      tick: 1,
      timestamp: SEED_TIMESTAMP,
    });
    expect(coordinated.length).toBeGreaterThanOrEqual(2);
    expect(coordinated[0]!.priorityScore).toBeGreaterThanOrEqual(coordinated[1]!.priorityScore);
  });

  it('SupplyScout detects warehouse stock shortages against thresholds', () => {
    const state = createInitialSwarmState();
    const out = evaluateWarehouseSupplies(state.warehouses);
    expect(out.shortages.length).toBeGreaterThan(0);
    expect(out.totalUnitsByCategory.water).toBeGreaterThan(0);
  });

  it('FleetTracker advances en-route vehicles and marks arrivals', () => {
    const state = createInitialSwarmState();
    const routeRes = computeSafeRoute({
      originNodeId: 'wh-uppal',
      destinationNodeId: 'camp-chaderghat',
      nodes: state.roadNodes,
      edges: state.roadEdges,
      weather: state.weather,
    });
    expect(routeRes.ok).toBe(true);
    if (!routeRes.ok) return;

    const order = {
      ...state.orders[1]!,
      status: 'in_transit' as const,
      assignedVehicleId: 'veh-ts09-01',
      route: routeRes.value,
    };
    const veh = {
      ...state.vehicles[0]!,
      status: 'en_route' as const,
      currentNodeId: 'jct-lb-nagar',
      assignedOrderId: order.id,
    };

    const fleetOut = evaluateFleetTelemetry({
      vehicles: [veh],
      orders: [order],
      roadNodes: state.roadNodes,
      rng: createSeededRng(7),
    });
    expect(fleetOut.deliveredOrderIds).toContain(order.id);
    expect(fleetOut.updatedVehicles[0]?.status).toBe('available');
  });

  it('SafetyAuditor vetoes flooded routes, critical fuel, and overloaded cargo', () => {
    const state = createInitialSwarmState();
    const wh = state.warehouses[0]!;
    const veh = state.vehicles[0]!;
    const order = state.orders[1]!;

    const unsafeRoute: SafeRoute = {
      originNodeId: wh.nodeId,
      destinationNodeId: 'camp-chaderghat',
      pathNodeIds: [wh.nodeId, 'camp-chaderghat'],
      edgeIds: ['edge-1'],
      totalDistanceKm: 10,
      estimatedMinutes: 25,
      maxEdgeRisk: 88,
      averageRisk: 88,
      isSafe: false,
      reasons: ['Flooded causeway'],
    };

    const floodVeto = auditDispatchSafety({ order, vehicle: veh, route: unsafeRoute, warehouse: wh });
    expect(floodVeto.approved).toBe(false);

    const safeRoute: SafeRoute = { ...unsafeRoute, maxEdgeRisk: 32, averageRisk: 32, isSafe: true };
    const fuelVeto = auditDispatchSafety({
      order,
      vehicle: { ...veh, fuelPct: 10 },
      route: safeRoute,
      warehouse: wh,
    });
    expect(fuelVeto.approved).toBe(false);

    const approved = auditDispatchSafety({ order, vehicle: veh, route: safeRoute, warehouse: wh });
    expect(approved.approved).toBe(true);

    const overloadedVeto = auditDispatchSafety({
      order: { ...order, items: { water: 1000 } },
      vehicle: veh,
      route: safeRoute,
      warehouse: wh,
    });
    expect(overloadedVeto.approved).toBe(false);
  });

  it('SwarmMessageBus rejects invalid messages and maintains verifiable hash chain', () => {
    const bus = new SwarmMessageBus();
    const received: string[] = [];
    const unsub = bus.subscribe('broadcast', (msg) => received.push(msg.id));
    const valid = bus.publish({
      id: 'good-1',
      tick: 1,
      from: 'weatherSentinel',
      to: 'broadcast',
      topic: 'WEATHER_ALERT',
      payload: { ok: true },
      timestamp: SEED_TIMESTAMP,
    });
    expect(valid.ok).toBe(true);
    expect(received).toContain('good-1');
    unsub();

    const invalid = bus.publish({
      id: 'bad',
      tick: -1,
      from: 'weatherSentinel',
      to: 'broadcast',
      topic: 'WEATHER_ALERT',
      payload: {},
      timestamp: 'not-a-date',
    });
    expect(invalid.ok).toBe(false);

    bus.recordDecision({
      tick: 1,
      agent: 'weatherSentinel',
      inputs: { test: true },
      decision: 'Recorded',
      rationale: 'Valid decision',
      timestamp: SEED_TIMESTAMP,
    });
    const log = bus.getAuditLog();
    expect(verifyAuditChain(log)).toBe(true);

    const tampered = [{ ...log[0]!, decision: 'Tampered' }];
    expect(verifyAuditChain(tampered)).toBe(false);
  });
});
