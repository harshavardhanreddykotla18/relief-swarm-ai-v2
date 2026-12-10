import {
  TRIAGE_POPULATION_CAP,
  TRIAGE_POPULATION_WEIGHT,
  TRIAGE_URGENCY_WEIGHT,
  TRIAGE_VULNERABILITY_WEIGHT,
} from '@/config/constants';
import type { ReliefCamp, ReliefOrder, RiskLevel, SupplyCategory } from '@/domain/types';
import type { SwarmMessageBus } from './bus';

const URGENCY_SCORE_MAP: Readonly<Record<RiskLevel, number>> = {
  low: 0.25,
  moderate: 0.5,
  high: 0.8,
  critical: 1.0,
};

/**
 * Computes a deterministic 0-100 triage priority score from urgency,
 * camp population, and vulnerability index.
 */
export function calculateTriageScore(
  urgency: RiskLevel,
  population: number,
  vulnerabilityIndex: number,
): number {
  const urgencyComponent = URGENCY_SCORE_MAP[urgency] * TRIAGE_URGENCY_WEIGHT;
  const popNormalized = Math.min(1, Math.max(0, population) / TRIAGE_POPULATION_CAP);
  const populationComponent = popNormalized * TRIAGE_POPULATION_WEIGHT;
  const vulnNormalized = Math.min(1, Math.max(0, vulnerabilityIndex));
  const vulnerabilityComponent = vulnNormalized * TRIAGE_VULNERABILITY_WEIGHT;
  return Math.round(urgencyComponent + populationComponent + vulnerabilityComponent);
}

/**
 * Pure triage & autonomous order creation:
 * - Re-scores pending orders and sorts by descending priorityScore.
 * - Creates autonomous relief orders for high/critical camps that have unmet needs and no active order.
 */
export function coordinateReliefOrders(params: {
  orders: readonly ReliefOrder[];
  camps: readonly ReliefCamp[];
  tick: number;
  timestamp: string;
}): readonly ReliefOrder[] {
  const campMap = new Map(params.camps.map((c) => [c.id, c]));
  const activeCampIds = new Set(
    params.orders
      .filter((o) => o.status !== 'delivered' && o.status !== 'vetoed')
      .map((o) => o.campId),
  );

  const updatedOrders: ReliefOrder[] = params.orders.map((order) => {
    if (order.status !== 'pending' && order.status !== 'prioritised') {
      return order;
    }
    const camp = campMap.get(order.campId);
    const priorityScore = camp
      ? calculateTriageScore(order.urgency, camp.population, camp.vulnerabilityIndex)
      : order.priorityScore;
    return {
      ...order,
      status: 'prioritised',
      priorityScore,
      updatedAt: params.timestamp,
    };
  });

  for (const camp of params.camps) {
    const hasNeeds = Object.values(camp.neededSupplies).some((qty) => (qty ?? 0) > 0);
    if (!hasNeeds || activeCampIds.has(camp.id)) continue;
    if (camp.urgencyLevel !== 'high' && camp.urgencyLevel !== 'critical') continue;

    const items: Partial<Record<SupplyCategory, number>> = { ...camp.neededSupplies };
    const priorityScore = calculateTriageScore(
      camp.urgencyLevel,
      camp.population,
      camp.vulnerabilityIndex,
    );
    updatedOrders.push({
      id: `ord-auto-${params.tick}-${camp.id}`,
      campId: camp.id,
      campName: camp.name,
      warehouseId: null,
      items,
      urgency: camp.urgencyLevel,
      priorityScore,
      status: 'prioritised',
      assignedVehicleId: null,
      route: null,
      vetoReason: null,
      createdAt: params.timestamp,
      updatedAt: params.timestamp,
      createdBy: 'orderCoordinator',
    });
  }

  return [...updatedOrders].sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * Thin wrapper for OrderCoordinatorAgent that triages orders and publishes on the bus.
 */
export function runOrderCoordinatorAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  orders: readonly ReliefOrder[];
  camps: readonly ReliefCamp[];
  timestamp: string;
}): readonly ReliefOrder[] {
  const prioritised = coordinateReliefOrders(params);
  const topOrder = prioritised.find((o) => o.status === 'prioritised');

  params.bus.publish({
    id: `msg-oc-${params.tick}`,
    tick: params.tick,
    from: 'orderCoordinator',
    to: 'dispatch',
    topic: 'ORDER_PRIORITISED',
    payload: {
      prioritisedCount: prioritised.filter((o) => o.status === 'prioritised').length,
      topOrderId: topOrder?.id ?? null,
    },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'orderCoordinator',
    inputs: { orderCount: params.orders.length, campCount: params.camps.length },
    decision: topOrder
      ? `Top priority: ${topOrder.id} (${topOrder.campName}, score ${topOrder.priorityScore})`
      : 'No pending orders requiring triage',
    rationale: 'Triaged by urgency (45%), affected camp population (30%), and vulnerability (25%).',
    timestamp: params.timestamp,
  });

  return prioritised;
}
