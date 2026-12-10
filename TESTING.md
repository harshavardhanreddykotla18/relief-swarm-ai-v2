# Testing Strategy — Setu Swarm

## Test Suites

1. **Unit Tests (`tests/unit/`)**
   - `agents.test.ts`: Pure logic for `WeatherSentinel`, `FleetTracker`, `SupplyScout`, `RoutePlanner` (avoiding flooded causeways, fallback, missing nodes), `OrderCoordinator` (triage ordering), `SafetyAuditor` (flood/fuel/cargo vetoes), and `SwarmMessageBus` (Zod validation + SHA-256 hash chain).
   - `security.test.ts`: Zod `.strict()` rejection, bcrypt + HMAC session verification, login lockout & write rate limiting, CSRF verification, CSV formula-injection neutralization, log redaction, and zero-key offline fallbacks.
2. **Integration Tests (`tests/integration/`)**
   - `orchestrator.test.ts`: End-to-end deterministic tick loop (monsoon spike -> safe routing -> dispatch -> hash-chained audit verification).
   - `api.test.ts`: Route handlers for `/api/health`, `/api/orders`, `/api/swarm/tick`, `/api/routes/plan`, `/api/audit`, `/api/briefing` covering 401/403/400/413, CSRF rejection, XSS payload rejection, and idempotency keys.
3. **E2E & Security Header Tests (`tests/e2e/flow.spec.ts`)**
   - Playwright flow: verify CSP/security headers, sign in as coordinator, create relief order, run swarm tick, inspect verified audit log, verify custom 404.
4. **Accessibility Tests (`tests/a11y/axe.spec.ts`)**
   - `@axe-core/playwright` WCAG 2.2 AA scan across all 11 routes (0 violations required) + keyboard skip-link navigation.

## Commands

```bash
npm run test       # Vitest unit + integration with >=85% coverage threshold
npm run test:e2e   # Playwright E2E suite
npm run test:a11y  # Playwright + axe-core WCAG 2.2 AA suite
npm run verify     # lint + typecheck + test + build + audit
```
