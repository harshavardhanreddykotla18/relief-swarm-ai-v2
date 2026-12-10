import {
  VEHICLE_CRITICAL_FUEL_PCT,
  VEHICLE_FUEL_BURN_PER_KM,
  VEHICLE_LOW_FUEL_PCT,
} from '@/config/constants';
import type { SeededRng } from '@/domain/rng';
import type { ReliefOrder, RoadNode, Vehicle } from '@/domain/types';
import type { SwarmMessageBus } from './bus';

export interface FleetTrackerOutput {
  readonly updatedVehicles: readonly Vehicle[];
  readonly availableVehicleIds: readonly string[];
  readonly lowFuelVehicleIds: readonly string[];
  readonly deliveredOrderIds: readonly string[];
}

/**
 * Pure fleet telemetry step: advances en-route vehicles along their assigned safeRoute,
 * updates GPS coordinates and fuel, and marks arrivals.
 */
export function evaluateFleetTelemetry(params: {
  vehicles: readonly Vehicle[];
  orders: readonly ReliefOrder[];
  roadNodes: readonly RoadNode[];
  rng: SeededRng;
}): FleetTrackerOutput {
  const nodeMap = new Map(params.roadNodes.map((n) => [n.id, n]));
  const orderMap = new Map(params.orders.map((o) => [o.id, o]));
  const availableVehicleIds: string[] = [];
  const lowFuelVehicleIds: string[] = [];
  const deliveredOrderIds: string[] = [];

  const updatedVehicles = params.vehicles.map((vehicle) => {
    const jitterLat = params.rng.nextRange(-0.0012, 0.0012);
    const jitterLng = params.rng.nextRange(-0.0012, 0.0012);
    let nextVehicle: Vehicle = {
      ...vehicle,
      coordinates: {
        lat: Number((vehicle.coordinates.lat + jitterLat).toFixed(5)),
        lng: Number((vehicle.coordinates.lng + jitterLng).toFixed(5)),
      },
    };

    if (vehicle.status === 'en_route' && vehicle.assignedOrderId) {
      const order = orderMap.get(vehicle.assignedOrderId);
      const route = order?.route;
      if (route && route.pathNodeIds.length > 0) {
        const currentIdx = route.pathNodeIds.indexOf(vehicle.currentNodeId);
        const nextIdx = currentIdx >= 0 && currentIdx + 1 < route.pathNodeIds.length
          ? currentIdx + 1
          : route.pathNodeIds.length - 1;
        const targetNodeId = route.pathNodeIds[nextIdx] ?? vehicle.currentNodeId;
        const targetNode = nodeMap.get(targetNodeId);
        const hopKm = route.totalDistanceKm / Math.max(1, route.pathNodeIds.length - 1);
        const nextFuel = Math.max(0, Math.round(vehicle.fuelPct - hopKm * VEHICLE_FUEL_BURN_PER_KM));

        const arrived = nextIdx === route.pathNodeIds.length - 1;
        if (arrived && order) {
          deliveredOrderIds.push(order.id);
        }

        nextVehicle = {
          ...nextVehicle,
          currentNodeId: targetNodeId,
          coordinates: targetNode ? { ...targetNode.coordinates } : nextVehicle.coordinates,
          fuelPct: nextFuel,
          status: arrived ? 'available' : nextFuel <= VEHICLE_CRITICAL_FUEL_PCT ? 'stranded' : 'en_route',
          assignedOrderId: arrived ? null : vehicle.assignedOrderId,
        };
      }
    }

    if (nextVehicle.status === 'available' && nextVehicle.fuelPct > VEHICLE_CRITICAL_FUEL_PCT) {
      availableVehicleIds.push(nextVehicle.id);
    }
    if (nextVehicle.fuelPct <= VEHICLE_LOW_FUEL_PCT) {
      lowFuelVehicleIds.push(nextVehicle.id);
    }
    return nextVehicle;
  });

  return { updatedVehicles, availableVehicleIds, lowFuelVehicleIds, deliveredOrderIds };
}

/**
 * Thin wrapper that runs FleetTracker and publishes telemetry on the SwarmMessageBus.
 */
export function runFleetTrackerAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  vehicles: readonly Vehicle[];
  orders: readonly ReliefOrder[];
  roadNodes: readonly RoadNode[];
  rng: SeededRng;
  timestamp: string;
}): FleetTrackerOutput {
  const result = evaluateFleetTelemetry(params);

  params.bus.publish({
    id: `msg-ft-${params.tick}`,
    tick: params.tick,
    from: 'fleetTracker',
    to: 'dispatch',
    topic: 'FLEET_TELEMETRY',
    payload: {
      availableCount: result.availableVehicleIds.length,
      lowFuelCount: result.lowFuelVehicleIds.length,
      deliveredOrderIds: result.deliveredOrderIds,
    },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'fleetTracker',
    inputs: { totalVehicles: params.vehicles.length },
    decision: `${result.availableVehicleIds.length} vehicles ready; ${result.deliveredOrderIds.length} deliveries completed`,
    rationale:
      result.lowFuelVehicleIds.length > 0
        ? `Low fuel alert on ${result.lowFuelVehicleIds.join(', ')}; excluded from long-haul dispatch.`
        : 'All active fleet units maintain safe fuel reserves.',
    timestamp: params.timestamp,
  });

  return result;
}
