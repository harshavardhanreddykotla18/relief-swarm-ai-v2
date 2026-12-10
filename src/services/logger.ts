/**
 * Structured JSON logger with automatic redaction of secrets and sensitive fields.
 */

const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'secret',
  'authorization',
  'cookie',
  'apikey',
  'gemini_api_key',
  'session_secret',
]);

function redactValue(key: string, value: unknown): unknown {
  if (SENSITIVE_KEYS.has(key.toLowerCase())) {
    return '[REDACTED]';
  }
  if (typeof value === 'string' && key.toLowerCase().includes('email')) {
    const parts = value.split('@');
    if (parts.length === 2 && parts[0]) {
      return `${parts[0].slice(0, 2)}***@${parts[1]}`;
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return redactObject(value as Record<string, unknown>);
  }
  return value;
}

/**
 * Returns a shallow-to-nested copy of `meta` with sensitive keys redacted.
 */
export function redactObject(meta: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(meta)) {
    out[key] = redactValue(key, val);
  }
  return out;
}

/**
 * Emits a structured log line with PII/secret redaction.
 */
export function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {},
): void {
  if (process.env.NODE_ENV === 'test') return;
  const payload = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...redactObject(meta),
  });
  if (level === 'error') {
    console.error(payload);
  } else if (level === 'warn') {
    console.warn(payload);
  } else {
    console.info(payload);
  }
}
