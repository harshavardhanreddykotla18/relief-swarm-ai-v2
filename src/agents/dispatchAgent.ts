import { FLOOD_EDGE_VETO_RISK } from '@/config/constants';
import type {
  DistrictWeather,
  ReliefCamp,
  ReliefOrder,
  RoadEdge,
  RoadNode,
  Vehicle,
  Warehouse,
} from '@/domain/types';
import type { SwarmMessageBus } from './bus';
import { computeSafeRoute, runRoutePlannerAgent } from './routePlannerAgent';
import { runSafetyAuditorAgent } from './safetyAuditorAgent';

export interface DispatchOutput {
  readonly orders: readonly ReliefOrder[];
  readonly vehicles: readonly Vehicle[];
  readonly warehouses: readonly Warehouse[];
  readonly dispatchedCount: number;
  readonly reroutedCount: number;
  readonly vetoedCount: number;
}

function hasSufficientStock(order: ReliefOrder, warehouse: Warehouse): boolean {
  return Object.entries(order.items).every(([cat, qty]) => {
    if (!qty || qty <= 0) return true;
    const stock = warehouse.inventory.find((i) => i.category === cat);
    return stock !== undefined && stock.quantity >= qty;
  });
}

function deductWarehouseStock(warehouse: Warehouse, order: ReliefOrder): Warehouse {
  return {
    ...warehouse,
    inventory: warehouse.inventory.map((item) => {
      const used = order.items[item.category] ?? 0;
      return used > 0 ? { ...item, quantity: Math.max(0, item.quantity - used) } : item;
    }),
  };
}

/**
 * Coordinates deliveries:
 * 1. Marks completed orders as `delivered` when FleetTracker reports arrival.
 * 2. Re-routes active `in_transit` orders if weather spikes push their current route above safe limits.
 * 3. Matches `prioritised` orders to available vehicles + safe routes, subject to SafetyAuditor approval.
 */
export function runDispatchAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  orders: readonly ReliefOrder[];
  vehicles: readonly Vehicle[];
  warehouses: readonly Warehouse[];
  camps: readonly ReliefCamp[];
  nodes: readonly RoadNode[];
  edges: readonly RoadEdge[];
  weather: readonly DistrictWeather[];
  deliveredOrderIds: readonly string[];
  timestamp: string;
}): DispatchOutput {
  const campMap = new Map(params.camps.map((c) => [c.id, c]));
  const deliveredSet = new Set(params.deliveredOrderIds);

  let nextVehicles = params.vehicles.map((v) => ({ ...v }));
  const nextWarehouses: Warehouse[] = params.warehouses.map((w) => ({
    ...w,
    inventory: w.inventory.map((i) => ({ ...i })),
  }));

  let dispatchedCount = 0;
  let reroutedCount = 0;
  let vetoedCount = 0;

  const nextOrders: ReliefOrder[] = params.orders.map((order) => {
    if (deliveredSet.has(order.id)) {
      return { ...order, status: 'delivered', updatedAt: params.timestamp };
    }

    if ((order.status === 'in_transit' || order.status === 'dispatched') && order.route) {
      const vehicle = nextVehicles.find((v) => v.id === order.assignedVehicleId);
      const destNode = campMap.get(order.campId)?.nodeId;
      if (vehicle && destNode) {
        const refreshed = computeSafeRoute({
          originNodeId: vehicle.currentNodeId,
          destinationNodeId: destNode,
          nodes: params.nodes,
          edges: params.edges,
          weather: params.weather,
          avoidFlooded: true,
        });
        if (refreshed.ok && order.route.maxEdgeRisk >= FLOOD_EDGE_VETO_RISK) {
          reroutedCount += 1;
          return {
            ...order,
            status: 'rerouted',
            route: refreshed.value,
            updatedAt: params.timestamp,
          };
        }
      }
      return { ...order, status: 'in_transit', updatedAt: params.timestamp };
    }

    if (order.status !== 'prioritised') {
      return order;
    }

    const camp = campMap.get(order.campId);
    if (!camp) return order;

    for (let wIdx = 0; wIdx < nextWarehouses.length; wIdx += 1) {
      const warehouse = nextWarehouses[wIdx];
      if (!warehouse || !hasSufficientStock(order, warehouse)) continue;

      const candidateVehicle = nextVehicles.find(
        (v) => v.status === 'available' && v.currentNodeId === warehouse.nodeId,
      ) ?? nextVehicles.find((v) => v.status === 'available');

      if (!candidateVehicle) continue;

      const routeRes = runRoutePlannerAgent({
        bus: params.bus,
        tick: params.tick,
        originNodeId: warehouse.nodeId,
        destinationNodeId: camp.nodeId,
        nodes: params.nodes,
        edges: params.edges,
        weather: params.weather,
        timestamp: params.timestamp,
      });
      if (!routeRes.ok) continue;

      const verdict = runSafetyAuditorAgent({
        bus: params.bus,
        tick: params.tick,
        order,
        vehicle: candidateVehicle,
        route: routeRes.value,
        warehouse,
        timestamp: params.timestamp,
      });

      if (!verdict.approved) {
        vetoedCount += 1;
        return {
          ...order,
          status: 'vetoed',
          vetoReason: verdict.reason,
          route: routeRes.value,
          updatedAt: params.timestamp,
        };
      }

      nextWarehouses[wIdx] = deductWarehouseStock(warehouse, order);
      nextVehicles = nextVehicles.map((v) =>
        v.id === candidateVehicle.id
          ? {
              ...v,
              status: 'en_route',
              currentNodeId: warehouse.nodeId,
              coordinates: { ...warehouse.coordinates },
              assignedOrderId: order.id,
            }
          : v,
      );
      dispatchedCount += 1;

      return {
        ...order,
        warehouseId: warehouse.id,
        assignedVehicleId: candidateVehicle.id,
        route: routeRes.value,
        status: 'dispatched',
        vetoReason: null,
        updatedAt: params.timestamp,
      };
    }

    return order;
  });

  params.bus.publish({
    id: `msg-dp-${params.tick}`,
    tick: params.tick,
    from: 'dispatch',
    to: 'orchestrator',
    topic: 'DISPATCH_PROPOSED',
    payload: { dispatchedCount, reroutedCount, vetoedCount },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'dispatch',
    inputs: { pendingOrPrioritised: params.orders.length },
    decision: `Dispatched ${dispatchedCount}, rerouted ${reroutedCount}, vetoed ${vetoedCount}`,
    rationale: 'Matched highest-priority relief orders to available vehicles with SafetyAuditor clearance.',
    timestamp: params.timestamp,
  });

  return {
    orders: nextOrders,
    vehicles: nextVehicles,
    warehouses: nextWarehouses,
    dispatchedCount,
    reroutedCount,
    vetoedCount,
  };
}
