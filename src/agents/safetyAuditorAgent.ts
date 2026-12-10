import { FLOOD_EDGE_VETO_RISK, VEHICLE_CRITICAL_FUEL_PCT } from '@/config/constants';
import type { ReliefOrder, SafeRoute, Vehicle, Warehouse } from '@/domain/types';
import type { SwarmMessageBus } from './bus';

export interface SafetyAuditVerdict {
  readonly approved: boolean;
  readonly reason: string;
}

/**
 * Estimates total cargo weight in kg for a relief order using warehouse item weights.
 */
export function estimateOrderWeightKg(order: ReliefOrder, warehouse: Warehouse): number {
  let totalKg = 0;
  for (const stock of warehouse.inventory) {
    const qty = order.items[stock.category] ?? 0;
    totalKg += qty * stock.unitWeightKg;
  }
  return Math.round(totalKg);
}

/**
 * Pure safety audit check: independently vetoes unsafe dispatches
 * (flooded routes, low-fuel vehicles, or overloaded cargo).
 */
export function auditDispatchSafety(params: {
  order: ReliefOrder;
  vehicle: Vehicle;
  route: SafeRoute;
  warehouse: Warehouse;
}): SafetyAuditVerdict {
  if (!params.route.isSafe || params.route.maxEdgeRisk >= FLOOD_EDGE_VETO_RISK) {
    return {
      approved: false,
      reason: `VETOED: Route max edge risk (${params.route.maxEdgeRisk}/100) exceeds flood safety limit (${FLOOD_EDGE_VETO_RISK}).`,
    };
  }

  if (params.vehicle.fuelPct <= VEHICLE_CRITICAL_FUEL_PCT) {
    return {
      approved: false,
      reason: `VETOED: Vehicle ${params.vehicle.callsign} fuel (${params.vehicle.fuelPct}%) is at or below critical threshold.`,
    };
  }

  const cargoKg = estimateOrderWeightKg(params.order, params.warehouse);
  if (cargoKg > params.vehicle.capacityKg) {
    return {
      approved: false,
      reason: `VETOED: Cargo weight (${cargoKg} kg) exceeds ${params.vehicle.callsign} capacity (${params.vehicle.capacityKg} kg).`,
    };
  }

  return {
    approved: true,
    reason: `APPROVED: Route risk ${params.route.maxEdgeRisk}/100, fuel ${params.vehicle.fuelPct}%, cargo ${cargoKg}/${params.vehicle.capacityKg} kg.`,
  };
}

/**
 * Thin wrapper for SafetyAuditorAgent that publishes audit verdicts to the bus.
 */
export function runSafetyAuditorAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  order: ReliefOrder;
  vehicle: Vehicle;
  route: SafeRoute;
  warehouse: Warehouse;
  timestamp: string;
}): SafetyAuditVerdict {
  const verdict = auditDispatchSafety(params);

  params.bus.publish({
    id: `msg-sa-${params.tick}-${params.order.id}`,
    tick: params.tick,
    from: 'safetyAuditor',
    to: 'dispatch',
    topic: 'SAFETY_AUDIT_RESULT',
    payload: {
      orderId: params.order.id,
      vehicleId: params.vehicle.id,
      approved: verdict.approved,
      reason: verdict.reason,
    },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'safetyAuditor',
    inputs: {
      orderId: params.order.id,
      vehicleCallsign: params.vehicle.callsign,
      maxEdgeRisk: params.route.maxEdgeRisk,
    },
    decision: verdict.approved ? `Approved ${params.order.id}` : `Vetoed ${params.order.id}`,
    rationale: verdict.reason,
    timestamp: params.timestamp,
  });

  return verdict;
}
