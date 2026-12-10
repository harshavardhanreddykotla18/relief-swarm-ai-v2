import { NextResponse } from 'next/server';
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from '@/config/constants';
import { LoginInputSchema } from '@/domain/schemas';
import {
  authenticateCredentials,
  generateCsrfToken,
  recordFailedLogin,
  resetLoginAttempts,
  signSessionToken,
} from '@/services/authService';
import { readBoundedJson } from '@/services/httpHelpers';
import { logEvent } from '@/services/logger';
import { checkLoginRateLimitDistributed } from '@/services/rateLimitService';

/** Authenticates a user, sets signed httpOnly session cookie and CSRF cookie. */
export async function POST(request: Request): Promise<NextResponse> {
  const bodyRes = await readBoundedJson(request);
  if (!bodyRes.ok) return bodyRes.error;

  const parsed = LoginInputSchema.safeParse(bodyRes.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid login credentials format', code: 'VALIDATION_ERROR' },
      { status: 400 },
    );
  }

  const clientIp = request.headers.get('x-forwarded-for') ?? 'local';
  const rateKey = `${clientIp}:${parsed.data.email.toLowerCase()}`;
  const rateCheck = await checkLoginRateLimitDistributed(rateKey);
  if (!rateCheck.ok) {
    return NextResponse.json(
      { error: rateCheck.error, code: 'LOCKED_OUT' },
      { status: 429 },
    );
  }

  const authRes = authenticateCredentials(parsed.data.email, parsed.data.password);
  if (!authRes.ok) {
    recordFailedLogin(rateKey);
    logEvent('warn', 'auth_login_failed', { email: parsed.data.email, ip: clientIp });
    return NextResponse.json(
      { error: authRes.error, code: 'INVALID_CREDENTIALS' },
      { status: 401 },
    );
  }

  resetLoginAttempts(rateKey);
  const sessionToken = signSessionToken(authRes.value);
  const csrfToken = generateCsrfToken();
  const isHttps =
    request.headers.get('x-forwarded-proto') === 'https' || request.url.startsWith('https://');

  logEvent('info', 'auth_login_success', {
    userId: authRes.value.id,
    role: authRes.value.role,
  });

  const response = NextResponse.json({ user: authRes.value, csrfToken });
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isHttps,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
