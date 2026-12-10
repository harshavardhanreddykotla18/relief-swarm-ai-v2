import { NextResponse } from 'next/server';
import { IDEMPOTENCY_HEADER_NAME } from '@/config/constants';
import { CreateOrderInputSchema } from '@/domain/schemas';
import { enforceMutationSecurity, readBoundedJson } from '@/services/httpHelpers';
import { logEvent } from '@/services/logger';
import { createReliefOrder, getSwarmState } from '@/services/swarmStore';

/** Lists all relief orders in priority/recency order. */
export async function GET(): Promise<NextResponse> {
  const state = await getSwarmState();
  return NextResponse.json({ orders: state.orders });
}

/**
 * Creates a new relief order.
 * Enforces coordinator/driver RBAC, CSRF token, Zod validation, and idempotency keys.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const sec = await enforceMutationSecurity(request, ['coordinator', 'driver']);
  if (!sec.ok) return sec.error;

  const bodyRes = await readBoundedJson(request);
  if (!bodyRes.ok) return bodyRes.error;

  const parsed = CreateOrderInputSchema.safeParse(bodyRes.value);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid relief order input',
        code: 'VALIDATION_ERROR',
      },
      { status: 400 },
    );
  }

  const idempotencyKey = request.headers.get(IDEMPOTENCY_HEADER_NAME);
  const created = await createReliefOrder({
    input: parsed.data,
    createdBy: sec.value.email,
    idempotencyKey,
  });

  if (!created.ok) {
    return NextResponse.json(
      { error: created.error, code: 'ORDER_CREATION_FAILED' },
      { status: 400 },
    );
  }

  logEvent('info', 'relief_order_created', {
    orderId: created.value.order.id,
    campId: created.value.order.campId,
    deduplicated: created.value.deduplicated,
    actorId: sec.value.id,
  });

  return NextResponse.json(
    { order: created.value.order, deduplicated: created.value.deduplicated },
    { status: created.value.deduplicated ? 200 : 201 },
  );
}
