# Architectural & Engineering Decisions

1. **In-Memory Store with Seeded Mulberry32 PRNG (`swarmStore.ts`, `rng.ts`)**
   - *Decision*: Use a deterministic in-memory `SwarmState` store initialized from `seedData.ts` instead of an external database.
   - *Rationale*: Enables zero-setup evaluation (`npm install && npm run verify && npm run dev`) with 100% reproducible agent ticks and test assertions.
2. **Pure JS `bcryptjs` over Native `argon2`**
   - *Decision*: Use `bcryptjs` for password hashing.
   - *Rationale*: Avoids native C++ build-toolchain issues across Windows/Linux CI environments while maintaining salted slow hashing.
3. **Nonce-Based CSP without `unsafe-inline` or `unsafe-eval` (`middleware.ts`)**
   - *Decision*: Generate a per-request UUID nonce in Next.js middleware and restrict `script-src` and `style-src` to `'self' 'nonce-...'`.
   - *Rationale*: Eliminates inline script/style XSS vectors while allowing OpenStreetMap tiles and Open-Meteo weather endpoints.
4. **Leaflet CircleMarkers + Mandatory `AccessibleLocationTable`**
   - *Decision*: Render map entities via `L.circleMarker` and always pair `SwarmMap` with `AccessibleLocationTable`.
   - *Rationale*: Avoids external marker icon asset dependencies and guarantees WCAG 2.2 AA parity for screen-reader and keyboard users.
5. **Dual-Layer LLM Fallback (`llmService.ts`)**
   - *Decision*: Isolate optional Gemini calls behind a server-only route with strict JSON schema validation and a deterministic rule-based fallback.
   - *Rationale*: Guarantees full functionality with zero API keys and prevents prompt-injection or malformed LLM responses from affecting application state.
