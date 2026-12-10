# Setu Swarm — Monsoon Signal

**Setu Swarm** (*setu* = bridge) is an AI-powered emergency response and supply chain platform that coordinates essential supply distribution (water, food kits, medicine, blankets, fuel) during monsoon flooding across Hyderabad and Telangana districts.

## Quick Start (Zero API Keys Required)

```bash
npm install
npm run verify
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The platform runs 100% offline/without any API keys using bundled Telangana monsoon weather fixtures and deterministic rule-based situation briefings (with optional Open-Meteo and Gemini enhancements when available).

## Seeded Demo Credentials (Demo Environment Only)

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| Coordinator | `coordinator@setuswarm.in` | `MonsoonBridge#2026` | Run swarm ticks, create orders, dispatch convoys |
| Driver | `driver@setuswarm.in` | `ConvoyDriver#2026` | Create relief orders, inspect routes |
| Viewer | `viewer@setuswarm.in` | `ReliefViewer#2026` | Read-only monitoring & audit inspection |

## Architecture

```mermaid
flowchart LR
  WS["WeatherSentinelAgent"] --> BUS["SwarmMessageBus (Zod + SHA-256 Audit)"]
  FT["FleetTrackerAgent"] --> BUS
  SS["SupplyScoutAgent"] --> BUS
  BUS --> OC["OrderCoordinatorAgent"]
  BUS --> RP["RoutePlannerAgent (Dijkstra)"]
  OC --> DP["DispatchAgent"]
  RP --> DP
  DP --> SA["SafetyAuditorAgent (Veto)"]
  SA --> ORCH["Orchestrator Tick Loop"]
```

## Available Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` — ESLint (`next/core-web-vitals`, `jsx-a11y`, `security`)
- `npm run typecheck` — TypeScript `strict` + `noUncheckedIndexedAccess`
- `npm run test` — Vitest unit & integration suite with >=85% coverage gate
- `npm run test:e2e` — Playwright end-to-end flow & security header tests
- `npm run test:a11y` — Playwright + `@axe-core/playwright` WCAG 2.2 AA scan across all routes
- `npm run audit` — `npm audit --audit-level=high`
- `npm run verify` — Single-command gate (`lint && typecheck && test && build && audit`)

## Deployment (Vercel / Serverless)

Setu Swarm is stateless and serverless-safe:
- **Deterministic Simulation Baseline**: On cold starts, `deriveDeterministicBaselineState()` computes a deterministic world state from `(seed + 5-minute time bucket)` so any serverless instance returns identical baseline telemetry.
- **Persistent State & Rate Limiting**: Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (Upstash Redis free tier) so user-created orders, swarm ticks, idempotency keys, and `@upstash/ratelimit` sliding windows persist across serverless invocations. When unset, the app falls back to `InMemorySwarmRepository` so zero-key local evaluation works out of the box.
- **Stateless Sessions**: Authentication uses HMAC-SHA256 signed `httpOnly` `SameSite=Strict` cookies (no server session store). Set `SESSION_SECRET` (32+ chars) in production.
- **Optional LLM**: Set `GEMINI_API_KEY` for Gemini situation briefings; falls back deterministically when absent.
- **Environment Variables** (see `.env.example`): `SESSION_SECRET`, `GEMINI_API_KEY` (optional), `UPSTASH_REDIS_REST_URL` (optional), `UPSTASH_REDIS_REST_TOKEN` (optional), `OFFLINE_WEATHER_ONLY` (optional).
