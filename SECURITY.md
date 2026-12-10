# Security Policy & Controls — Setu Swarm

## Threat Model & Defenses

1. **Secrets & Environment Isolation**
   - `GEMINI_API_KEY` and `SESSION_SECRET` are read strictly in server-side code (`llmService.ts`, `authService.ts`) and never exposed to `NEXT_PUBLIC_*` variables or client bundles.
   - `.env` is ignored via `.gitignore`; only `.env.example` is committed.
2. **HTTP Security Headers (`next.config.ts`, `src/middleware.ts`)**
   - Nonce-based `Content-Security-Policy` (`default-src 'self'`, `script-src 'self' 'nonce-...'`, `style-src 'self' 'nonce-...'`, no `unsafe-inline` or `unsafe-eval`, explicit allowlist for `https://*.tile.openstreetmap.org` and `https://api.open-meteo.com`).
   - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` + `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `Cross-Origin-Resource-Policy`.
3. **Authentication, RBAC & CSRF (`src/services/authService.ts`, `src/services/httpHelpers.ts`)**
   - Passwords hashed with `bcryptjs` (cost 10).
   - Sessions stored in HMAC-SHA256 signed `httpOnly`, `SameSite=Strict`, `Secure` (in production) cookies verified with `timingSafeEqual`.
   - Server-side RBAC enforced on every mutating API route (`/api/swarm/tick` -> `coordinator`; `/api/orders` -> `coordinator | driver`).
   - Double-submit CSRF tokens (`setu_csrf` cookie + `x-csrf-token` header) verified with `timingSafeEqual`.
4. **Abuse & Injection Prevention**
   - Login rate limiting & brute-force lockout (`5` failures -> `15 min` lockout) and per-client write rate limiting (`60 req/min`).
   - Idempotency keys (`idempotency-key` header) on `/api/orders` prevent duplicate relief dispatches.
   - Strict Zod `.strict()` schemas on all API inputs and agent bus messages; `16 KB` max JSON body size; typed error responses that never leak stack traces.
   - No `dangerouslySetInnerHTML`, no `eval`/`Function`. Optional Gemini briefing output is sanitized and validated against `BriefingOutputSchema`.
   - Audit log entries are SHA-256 hash-chained (`verifyAuditChain`) and CSV exports neutralize spreadsheet formula injection (`CWE-1236`).
5. **Structured Logging**
   - `src/services/logger.ts` redacts `password`, `token`, `secret`, `apiKey`, and masks emails.
