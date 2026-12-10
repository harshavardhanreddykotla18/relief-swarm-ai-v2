import { NextResponse } from 'next/server';
import { getSwarmState } from '@/services/swarmStore';

/** Health check endpoint for readiness probes and Playwright webServer. */
export async function GET(): Promise<NextResponse> {
  const state = await getSwarmState();
  return NextResponse.json({
    status: 'ok',
    tick: state.tick,
    timestamp: state.lastUpdated,
  });
}
