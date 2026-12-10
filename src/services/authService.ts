import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  LOGIN_LOCKOUT_MS,
  LOGIN_RATE_LIMIT_MAX,
  LOGIN_RATE_LIMIT_WINDOW_MS,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  WRITE_RATE_LIMIT_MAX,
  WRITE_RATE_LIMIT_WINDOW_MS,
} from '@/config/constants';
import { err, ok, type Result } from '@/domain/result';
import type { UserRole } from '@/domain/types';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: UserRole;
}

interface StoredDemoAccount extends AuthUser {
  readonly passwordHash: string;
}

interface RateLimitBucket {
  count: number;
  windowStart: number;
  lockedUntil: number;
}

const globalStore = globalThis as unknown as {
  __setuSessionSecret?: string;
  __setuLoginBuckets?: Map<string, RateLimitBucket>;
  __setuWriteBuckets?: Map<string, RateLimitBucket>;
  __setuDemoAccounts?: readonly StoredDemoAccount[];
};

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (!globalStore.__setuSessionSecret) {
    globalStore.__setuSessionSecret = randomBytes(32).toString('hex');
  }
  return globalStore.__setuSessionSecret;
}

function getDemoAccounts(): readonly StoredDemoAccount[] {
  if (!globalStore.__setuDemoAccounts) {
    globalStore.__setuDemoAccounts = [
      {
        id: 'usr-coord-1',
        email: 'coordinator@setuswarm.in',
        name: 'Ananya Sharma',
        role: 'coordinator',
        passwordHash: bcrypt.hashSync('MonsoonBridge#2026', 10),
      },
      {
        id: 'usr-driver-1',
        email: 'driver@setuswarm.in',
        name: 'Ramesh Babu',
        role: 'driver',
        passwordHash: bcrypt.hashSync('ConvoyDriver#2026', 10),
      },
      {
        id: 'usr-viewer-1',
        email: 'viewer@setuswarm.in',
        name: 'NDRF Observer',
        role: 'viewer',
        passwordHash: bcrypt.hashSync('ReliefViewer#2026', 10),
      },
    ];
  }
  return globalStore.__setuDemoAccounts;
}

function getLoginBuckets(): Map<string, RateLimitBucket> {
  if (!globalStore.__setuLoginBuckets) {
    globalStore.__setuLoginBuckets = new Map();
  }
  return globalStore.__setuLoginBuckets;
}

function getWriteBuckets(): Map<string, RateLimitBucket> {
  if (!globalStore.__setuWriteBuckets) {
    globalStore.__setuWriteBuckets = new Map();
  }
  return globalStore.__setuWriteBuckets;
}

/** Checks and updates login rate-limit / brute-force lockout for a key. */
export function checkLoginRateLimit(key: string, now = Date.now()): Result<void, string> {
  const buckets = getLoginBuckets();
  const bucket = buckets.get(key);
  if (!bucket) return ok(undefined);

  if (bucket.lockedUntil > now) {
    const mins = Math.ceil((bucket.lockedUntil - now) / 60_000);
    return err(`Too many failed login attempts. Try again in ${mins} minute(s).`);
  }
  if (now - bucket.windowStart > LOGIN_RATE_LIMIT_WINDOW_MS) {
    buckets.delete(key);
  }
  return ok(undefined);
}

/** Records a failed login attempt and locks the key if threshold is reached. */
export function recordFailedLogin(key: string, now = Date.now()): void {
  const buckets = getLoginBuckets();
  const existing = buckets.get(key);
  if (!existing || now - existing.windowStart > LOGIN_RATE_LIMIT_WINDOW_MS) {
    buckets.set(key, { count: 1, windowStart: now, lockedUntil: 0 });
    return;
  }
  const nextCount = existing.count + 1;
  buckets.set(key, {
    count: nextCount,
    windowStart: existing.windowStart,
    lockedUntil: nextCount >= LOGIN_RATE_LIMIT_MAX ? now + LOGIN_LOCKOUT_MS : 0,
  });
}

/** Clears failed login attempts after a successful sign-in. */
export function resetLoginAttempts(key: string): void {
  getLoginBuckets().delete(key);
}

/** Enforces per-client rate limiting on write/mutation endpoints. */
export function checkWriteRateLimit(key: string, now = Date.now()): Result<void, string> {
  const buckets = getWriteBuckets();
  const existing = buckets.get(key);
  if (!existing || now - existing.windowStart > WRITE_RATE_LIMIT_WINDOW_MS) {
    buckets.set(key, { count: 1, windowStart: now, lockedUntil: 0 });
    return ok(undefined);
  }
  if (existing.count >= WRITE_RATE_LIMIT_MAX) {
    return err('Rate limit exceeded for write operations. Please slow down.');
  }
  existing.count += 1;
  return ok(undefined);
}

/** Authenticates user credentials against bcrypt-hashed demo accounts. */
export function authenticateCredentials(
  email: string,
  password: string,
): Result<AuthUser, string> {
  const normalized = email.trim().toLowerCase();
  const account = getDemoAccounts().find((a) => a.email === normalized);
  if (!account || !bcrypt.compareSync(password, account.passwordHash)) {
    return err('Invalid email or password.');
  }
  return ok({
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
  });
}

/** Creates an HMAC-SHA256 signed session token containing user identity and expiry. */
export function signSessionToken(user: AuthUser, nowSec = Math.floor(Date.now() / 1000)): string {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getSessionSecret()).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

/** Verifies an HMAC-SHA256 signed session token using constant-time comparison. */
export function verifySessionToken(
  token: string,
  nowSec = Math.floor(Date.now() / 1000),
): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = createHmac('sha256', getSessionSecret()).update(encoded).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      name?: string;
      role?: UserRole;
      exp?: number;
    };
    if (
      !parsed.sub ||
      !parsed.email ||
      !parsed.name ||
      !parsed.role ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < nowSec
    ) {
      return null;
    }
    return {
      id: parsed.sub,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

/** Generates a random CSRF token. */
export function generateCsrfToken(): string {
  return randomBytes(24).toString('hex');
}

/** Verifies double-submit CSRF token from cookie and header using constant-time comparison. */
export function verifyCsrfPair(cookieToken: string | undefined, headerToken: string | null): boolean {
  if (!cookieToken || !headerToken) return false;
  const a = Buffer.from(cookieToken, 'utf8');
  const b = Buffer.from(headerToken, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Reads and verifies the current session user from Next.js request cookies. */
export async function getCurrentSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Extracts cookie + header CSRF tokens from a standard Web Request. */
export function verifyRequestCsrf(request: Request): boolean {
  const headerToken = request.headers.get(CSRF_HEADER_NAME);
  const cookieHeader = request.headers.get('cookie') ?? '';
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${CSRF_COOKIE_NAME}=`));
  const cookieToken = match ? decodeURIComponent(match.slice(CSRF_COOKIE_NAME.length + 1)) : undefined;
  return verifyCsrfPair(cookieToken, headerToken);
}

/** Extracts and verifies session user from a Request's Cookie header. */
export function getSessionUserFromRequest(request: Request): AuthUser | null {
  const cookieHeader = request.headers.get('cookie') ?? '';
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  const token = match ? decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1)) : undefined;
  if (!token) return null;
  return verifySessionToken(token);
}
