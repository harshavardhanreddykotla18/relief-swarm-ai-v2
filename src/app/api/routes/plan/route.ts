import { NextResponse } from 'next/server';
import { computeSafeRoute } from '@/agents/routePlannerAgent';
import { RoutePlanInputSchema } from '@/domain/schemas';
import { readBoundedJson } from '@/services/httpHelpers';
import { getSwarmState } from '@/services/swarmStore';

/**
 * Computes both the flood-safe route and the direct (potentially risky) comparison route
 * between two road graph nodes.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const bodyRes = await readBoundedJson(request);
  if (!bodyRes.ok) return bodyRes.error;

  const parsed = RoutePlanInputSchema.safeParse(bodyRes.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid route planning parameters', code: 'VALIDATION_ERROR' },
      { status: 400 },
    );
  }

  const state = await getSwarmState();
  const safeRoute = computeSafeRoute({
    originNodeId: parsed.data.originNodeId,
    destinationNodeId: parsed.data.destinationNodeId,
    nodes: state.roadNodes,
    edges: state.roadEdges,
    weather: state.weather,
    avoidFlooded: parsed.data.avoidFlooded,
  });

  const directRoute = computeSafeRoute({
    originNodeId: parsed.data.originNodeId,
    destinationNodeId: parsed.data.destinationNodeId,
    nodes: state.roadNodes,
    edges: state.roadEdges,
    weather: state.weather,
    avoidFlooded: false,
  });

  if (!safeRoute.ok && !directRoute.ok) {
    return NextResponse.json(
      { error: safeRoute.error, code: 'NO_ROUTE_FOUND' },
      { status: 404 },
    );
  }

  return NextResponse.json({
    safeRoute: safeRoute.ok ? safeRoute.value : null,
    safeError: safeRoute.ok ? null : safeRoute.error,
    riskyComparisonRoute: directRoute.ok ? directRoute.value : null,
  });
}
