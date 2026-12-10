import { NextResponse } from 'next/server';
import { BriefingInputSchema } from '@/domain/schemas';
import { readBoundedJson } from '@/services/httpHelpers';
import { generateSwarmBriefing } from '@/services/llmService';
import { getSwarmState } from '@/services/swarmStore';

/**
 * Generates an AI or deterministic situation briefing for the current swarm state.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const bodyRes = await readBoundedJson(request);
  if (!bodyRes.ok) return bodyRes.error;

  const parsed = BriefingInputSchema.safeParse(bodyRes.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid briefing request', code: 'VALIDATION_ERROR' },
      { status: 400 },
    );
  }

  const state = await getSwarmState();
  const briefing = await generateSwarmBriefing(state, parsed.data.focusDistrict);
  return NextResponse.json(briefing);
}
