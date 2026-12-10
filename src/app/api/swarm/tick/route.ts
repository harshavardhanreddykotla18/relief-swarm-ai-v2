import { NextResponse } from 'next/server';
import { SwarmTickInputSchema } from '@/domain/schemas';
import { enforceMutationSecurity, readBoundedJson } from '@/services/httpHelpers';
import { logEvent } from '@/services/logger';
import { advanceSwarmTick } from '@/services/swarmStore';

/**
 * Advances the agent swarm by one coordinated tick.
 * Restricted to authenticated coordinators with valid CSRF token.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const sec = await enforceMutationSecurity(request, ['coordinator']);
  if (!sec.ok) return sec.error;

  const bodyRes = await readBoundedJson(request);
  if (!bodyRes.ok) return bodyRes.error;

  const parsed = SwarmTickInputSchema.safeParse(bodyRes.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid tick parameters', code: 'VALIDATION_ERROR' },
      { status: 400 },
    );
  }

  const spikeDistrictId = parsed.data.simulateWeatherSpike
    ? parsed.data.districtId ?? 'hyd-central'
    : undefined;

  const nextState = await advanceSwarmTick({
    spikeDistrictId,
    seedOverride: parsed.data.seed,
  });

  logEvent('info', 'swarm_tick_executed', {
    tick: nextState.tick,
    actorId: sec.value.id,
    spikeDistrictId: spikeDistrictId ?? null,
  });

  return NextResponse.json(nextState);
}
