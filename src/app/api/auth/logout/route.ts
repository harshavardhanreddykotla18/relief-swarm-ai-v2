import { NextResponse } from 'next/server';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '@/config/constants';
import { verifyRequestCsrf } from '@/services/authService';

/** Signs out the current user by clearing session and CSRF cookies. */
export async function POST(request: Request): Promise<NextResponse> {
  if (!verifyRequestCsrf(request)) {
    return NextResponse.json(
      { error: 'Invalid or missing CSRF token', code: 'CSRF_FAILED' },
      { status: 403 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(CSRF_COOKIE_NAME, '', {
    httpOnly: false,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return response;
}
