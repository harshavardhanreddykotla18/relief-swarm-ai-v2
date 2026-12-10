import { NextResponse } from 'next/server';
import { CSRF_COOKIE_NAME, SESSION_TTL_SECONDS } from '@/config/constants';
import { generateCsrfToken, getSessionUserFromRequest } from '@/services/authService';

/** Returns the authenticated user (or null) and issues a CSRF cookie if absent. */
export async function GET(request: Request): Promise<NextResponse> {
  const user = getSessionUserFromRequest(request);
  const csrfToken = generateCsrfToken();
  const isProd = process.env.NODE_ENV === 'production';

  const response = NextResponse.json({ user, csrfToken });
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
