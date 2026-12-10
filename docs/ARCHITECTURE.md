# Architecture — Setu Swarm

## Layered Design

1. **Domain Layer (`src/domain/`, `src/config/`)**
   - Pure TypeScript types (`types.ts`), strict Zod schemas (`schemas.ts`), deterministic Mulberry32 PRNG (`rng.ts`), `Result<T, E>` (`result.ts`), and Hyderabad/Telangana simulation seed data (`seedData.ts`).
   - Named operational & security constants live in `src/config/constants.ts`.
2. **Agent Swarm Layer (`src/agents/`)**
   - Seven single-responsibility agents (`weatherSentinelAgent`, `fleetTrackerAgent`, `supplyScoutAgent`, `routePlannerAgent`, `orderCoordinatorAgent`, `dispatchAgent`, `safetyAuditorAgent`) + `orchestrator.ts` + `bus.ts`.
   - Each agent exports a pure, I/O-free function for unit testing plus a thin bus-connected wrapper.
   - All inter-agent messages pass through `SwarmMessageBus` with Zod validation and SHA-256 hash-chained decision logging.
3. **Services Layer (`src/services/`)**
   - `authService.ts`: bcrypt hashing, HMAC-SHA256 signed `httpOnly` `SameSite=Strict` cookies, double-submit CSRF verification, rate limiting, and brute-force lockout.
   - `weatherService.ts`: Open-Meteo integration with `revalidate` caching and offline fixture fallback.
   - `llmService.ts`: Optional server-only Gemini briefing with prompt-injection delimiting, Zod output validation, and deterministic fallback.
   - `auditService.ts`: Formula-injection-safe CSV export.
   - `swarmStore.ts`: In-memory state store with idempotency-key deduplication.
4. **App & UI Layer (`src/app/`, `src/components/`, `src/middleware.ts`)**
   - Security middleware injects per-request cryptographic nonces for CSP and strict security headers.
   - Server Components render initial state with unique page metadata; interactive client components hydrate dynamic controls and dynamically import Leaflet (`ssr: false`).
