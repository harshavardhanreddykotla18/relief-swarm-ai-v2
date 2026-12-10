import { NextResponse } from 'next/server';
import { MAX_JSON_BODY_BYTES } from '@/config/constants';
import { err, ok, type Result } from '@/domain/result';
import type { UserRole } from '@/domain/types';
import {
  getSessionUserFromRequest,
  verifyRequestCsrf,
  type AuthUser,
} from './authService';
import { checkWriteRateLimitDistributed } from './rateLimitService';

/**
 * Safely parses a JSON request body while enforcing MAX_JSON_BODY_BYTES.
 */
export async function readBoundedJson(request: Request): Promise<Result<unknown, NextResponse>> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_JSON_BODY_BYTES) {
    return err(
      NextResponse.json(
        { error: 'Payload Too Large', code: 'PAYLOAD_TOO_LARGE' },
        { status: 413 },
      ),
    );
  }

  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_JSON_BODY_BYTES) {
      return err(
        NextResponse.json(
          { error: 'Payload Too Large', code: 'PAYLOAD_TOO_LARGE' },
          { status: 413 },
        ),
      );
    }
    const parsed: unknown = raw.length > 0 ? JSON.parse(raw) : {};
    return ok(parsed);
  } catch {
    return err(
      NextResponse.json(
        { error: 'Malformed JSON request body', code: 'INVALID_JSON' },
        { status: 400 },
      ),
    );
  }
}

/**
 * Enforces authentication, server-side RBAC, CSRF validation, and distributed write rate-limiting
 * for mutating API routes.
 */
export async function enforceMutationSecurity(
  request: Request,
  allowedRoles: readonly UserRole[],
): Promise<Result<AuthUser, NextResponse>> {
  const user = getSessionUserFromRequest(request);
  if (!user) {
    return err(
      NextResponse.json({ error: 'Authentication required', code: 'UNAUTHENTICATED' }, { status: 401 }),
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return err(
      NextResponse.json(
        { error: 'Forbidden: insufficient role permissions', code: 'FORBIDDEN' },
        { status: 403 },
      ),
    );
  }

  if (!verifyRequestCsrf(request)) {
    return err(
      NextResponse.json({ error: 'Invalid or missing CSRF token', code: 'CSRF_FAILED' }, { status: 403 }),
    );
  }

  const clientIp = request.headers.get('x-forwarded-for') ?? 'local';
  const rateCheck = await checkWriteRateLimitDistributed(`${user.id}:${clientIp}`);
  if (!rateCheck.ok) {
    return err(
      NextResponse.json({ error: rateCheck.error, code: 'RATE_LIMITED' }, { status: 429 }),
    );
  }

  return ok(user);
}
