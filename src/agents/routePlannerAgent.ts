import {
  AVERAGE_CONVOY_SPEED_KMH,
  FLOOD_EDGE_VETO_RISK,
  RISK_SPEED_PENALTY_FACTOR,
  ROUTE_MAX_SAFE_SCORE,
  ROUTE_RISK_PENALTY_WEIGHT,
} from '@/config/constants';
import { err, ok, type Result } from '@/domain/result';
import type { DistrictWeather, RoadEdge, RoadNode, SafeRoute } from '@/domain/types';
import type { SwarmMessageBus } from './bus';

interface NeighborEdge {
  readonly to: string;
  readonly edge: RoadEdge;
  readonly dynamicRisk: number;
}

/**
 * Computes dynamic flood risk on a road edge by blending its base flood risk
 * with the current weather risk of its endpoint districts.
 */
export function computeDynamicEdgeRisk(
  edge: RoadEdge,
  nodeDistrictMap: ReadonlyMap<string, string>,
  weatherRiskMap: ReadonlyMap<string, number>,
): number {
  const fromRisk = weatherRiskMap.get(nodeDistrictMap.get(edge.from) ?? '') ?? 30;
  const toRisk = weatherRiskMap.get(nodeDistrictMap.get(edge.to) ?? '') ?? 30;
  const localWeather = Math.max(fromRisk, toRisk);
  return Math.min(100, Math.round(edge.baseFloodRisk * 0.65 + localWeather * 0.35));
}

function buildAdjacency(
  nodes: readonly RoadNode[],
  edges: readonly RoadEdge[],
  weather: readonly DistrictWeather[],
  avoidFlooded: boolean,
): Map<string, NeighborEdge[]> {
  const nodeDistrictMap = new Map(nodes.map((n) => [n.id, n.districtId]));
  const weatherRiskMap = new Map(weather.map((w) => [w.districtId, w.riskScore]));
  const adj = new Map<string, NeighborEdge[]>();

  for (const edge of edges) {
    if (!edge.isPassable) continue;
    const dynamicRisk = computeDynamicEdgeRisk(edge, nodeDistrictMap, weatherRiskMap);
    if (avoidFlooded && dynamicRisk >= FLOOD_EDGE_VETO_RISK) {
      continue;
    }
    const forward = adj.get(edge.from) ?? [];
    forward.push({ to: edge.to, edge, dynamicRisk });
    adj.set(edge.from, forward);

    const reverse = adj.get(edge.to) ?? [];
    reverse.push({ to: edge.from, edge, dynamicRisk });
    adj.set(edge.to, reverse);
  }
  return adj;
}

/**
 * Risk-weighted Dijkstra shortest/safest path finder over the Telangana road graph.
 * When `avoidFlooded` is true, edges with dynamic risk >= FLOOD_EDGE_VETO_RISK are excluded.
 * If no safe path exists, callers may retry with `avoidFlooded: false` to inspect the risky fallback.
 */
export function computeSafeRoute(params: {
  originNodeId: string;
  destinationNodeId: string;
  nodes: readonly RoadNode[];
  edges: readonly RoadEdge[];
  weather: readonly DistrictWeather[];
  avoidFlooded?: boolean;
}): Result<SafeRoute, string> {
  const avoidFlooded = params.avoidFlooded ?? true;
  const nodeIds = new Set(params.nodes.map((n) => n.id));
  if (!nodeIds.has(params.originNodeId) || !nodeIds.has(params.destinationNodeId)) {
    return err('Origin or destination node does not exist in the road graph.');
  }
  if (params.originNodeId === params.destinationNodeId) {
    return ok({
      originNodeId: params.originNodeId,
      destinationNodeId: params.destinationNodeId,
      pathNodeIds: [params.originNodeId],
      edgeIds: [],
      totalDistanceKm: 0,
      estimatedMinutes: 0,
      maxEdgeRisk: 0,
      averageRisk: 0,
      isSafe: true,
      reasons: ['Origin and destination are the same depot/camp node.'],
    });
  }

  const adj = buildAdjacency(params.nodes, params.edges, params.weather, avoidFlooded);
  const cost = new Map<string, number>([[params.originNodeId, 0]]);
  const prev = new Map<string, { nodeId: string; edge: RoadEdge; risk: number }>();
  const unvisited = new Set(params.nodes.map((n) => n.id));

  while (unvisited.size > 0) {
    let current: string | null = null;
    let bestCost = Infinity;
    for (const id of unvisited) {
      const c = cost.get(id) ?? Infinity;
      if (c < bestCost) {
        bestCost = c;
        current = id;
      }
    }
    if (current === null || bestCost === Infinity || current === params.destinationNodeId) {
      break;
    }
    unvisited.delete(current);

    for (const neighbor of adj.get(current) ?? []) {
      if (!unvisited.has(neighbor.to)) continue;
      const riskMultiplier = 1 + (neighbor.dynamicRisk / 100) * ROUTE_RISK_PENALTY_WEIGHT * 3;
      const edgeWeight = neighbor.edge.distanceKm * riskMultiplier;
      const candidate = bestCost + edgeWeight;
      if (candidate < (cost.get(neighbor.to) ?? Infinity)) {
        cost.set(neighbor.to, candidate);
        prev.set(neighbor.to, { nodeId: current, edge: neighbor.edge, risk: neighbor.dynamicRisk });
      }
    }
  }

  if (!prev.has(params.destinationNodeId)) {
    return err(
      avoidFlooded
        ? `No flood-safe route available from ${params.originNodeId} to ${params.destinationNodeId}.`
        : `No road path exists from ${params.originNodeId} to ${params.destinationNodeId}.`,
    );
  }

  const pathNodeIds: string[] = [params.destinationNodeId];
  const edgeIds: string[] = [];
  const reasons: string[] = [];
  let totalDistanceKm = 0;
  let maxEdgeRisk = 0;
  let riskSum = 0;
  let cursor = params.destinationNodeId;

  while (cursor !== params.originNodeId) {
    const step = prev.get(cursor);
    if (!step) break;
    pathNodeIds.unshift(step.nodeId);
    edgeIds.unshift(step.edge.id);
    totalDistanceKm += step.edge.distanceKm;
    maxEdgeRisk = Math.max(maxEdgeRisk, step.risk);
    riskSum += step.risk;
    reasons.unshift(`${step.edge.roadName} (${step.edge.distanceKm} km, risk ${step.risk}/100)`);
    cursor = step.nodeId;
  }

  const averageRisk = Math.round(riskSum / Math.max(1, edgeIds.length));
  const effectiveSpeed = AVERAGE_CONVOY_SPEED_KMH * (1 - (averageRisk / 100) * RISK_SPEED_PENALTY_FACTOR);
  const estimatedMinutes = Math.max(5, Math.round((totalDistanceKm / Math.max(12, effectiveSpeed)) * 60));
  const isSafe = maxEdgeRisk < FLOOD_EDGE_VETO_RISK && averageRisk <= ROUTE_MAX_SAFE_SCORE;

  return ok({
    originNodeId: params.originNodeId,
    destinationNodeId: params.destinationNodeId,
    pathNodeIds,
    edgeIds,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    estimatedMinutes,
    maxEdgeRisk,
    averageRisk,
    isSafe,
    reasons,
  });
}

/**
 * Thin wrapper for RoutePlannerAgent that computes a route and logs it to the SwarmMessageBus.
 */
export function runRoutePlannerAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  originNodeId: string;
  destinationNodeId: string;
  nodes: readonly RoadNode[];
  edges: readonly RoadEdge[];
  weather: readonly DistrictWeather[];
  timestamp: string;
}): Result<SafeRoute, string> {
  const safeResult = computeSafeRoute({ ...params, avoidFlooded: true });
  const finalResult = safeResult.ok ? safeResult : computeSafeRoute({ ...params, avoidFlooded: false });

  params.bus.publish({
    id: `msg-rp-${params.tick}-${params.originNodeId}-${params.destinationNodeId}`,
    tick: params.tick,
    from: 'routePlanner',
    to: 'dispatch',
    topic: 'ROUTE_COMPUTED',
    payload: finalResult.ok
      ? {
          originNodeId: params.originNodeId,
          destinationNodeId: params.destinationNodeId,
          isSafe: finalResult.value.isSafe,
          maxEdgeRisk: finalResult.value.maxEdgeRisk,
          totalDistanceKm: finalResult.value.totalDistanceKm,
        }
      : { error: finalResult.error },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'routePlanner',
    inputs: { origin: params.originNodeId, destination: params.destinationNodeId },
    decision: finalResult.ok
      ? `${finalResult.value.isSafe ? 'SAFE' : 'RISKY'} route (${finalResult.value.totalDistanceKm} km, max risk ${finalResult.value.maxEdgeRisk})`
      : 'No viable route found',
    rationale: finalResult.ok ? finalResult.value.reasons.join(' -> ') : finalResult.error,
    timestamp: params.timestamp,
  });

  return finalResult;
}
