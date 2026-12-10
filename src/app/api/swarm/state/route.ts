import { NextResponse } from 'next/server';
import { getSwarmState } from '@/services/swarmStore';

/** Returns the current deterministic SwarmState snapshot. */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json(await getSwarmState());
}
