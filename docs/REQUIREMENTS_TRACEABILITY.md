# Requirements Traceability Matrix

Every clause of the problem statement traces directly to implemented modules, automated tests, and live UI pages.

| Problem Statement Clause | Domain / Agent / Service Files | Automated Tests | Live UI Route(s) |
| :--- | :--- | :--- | :--- |
| **Monitor weather conditions** | `src/agents/weatherSentinelAgent.ts`, `src/services/weatherService.ts`, `src/domain/seedData.ts` | `tests/unit/agents.test.ts`, `tests/unit/security.test.ts` | `/weather`, `/dashboard` |
| **Monitor vehicle locations** | `src/agents/fleetTrackerAgent.ts`, `src/components/SwarmMap.tsx`, `src/components/AccessibleLocationTable.tsx` | `tests/unit/agents.test.ts` | `/fleet`, `/dashboard` |
| **Identify available supplies** | `src/agents/supplyScoutAgent.ts`, `src/domain/seedData.ts` | `tests/unit/agents.test.ts` | `/inventory` |
| **Determine safe delivery routes** | `src/agents/routePlannerAgent.ts`, `src/app/api/routes/plan/route.ts` | `tests/unit/agents.test.ts`, `tests/integration/api.test.ts` | `/routes` |
| **Autonomously coordinate relief orders** | `src/agents/orderCoordinatorAgent.ts`, `src/services/swarmStore.ts`, `src/app/api/orders/route.ts` | `tests/unit/agents.test.ts`, `tests/integration/api.test.ts`, `tests/e2e/flow.spec.ts` | `/orders`, `/dashboard` |
| **Coordinate deliveries (dispatch & reroute)** | `src/agents/dispatchAgent.ts`, `src/agents/safetyAuditorAgent.ts`, `src/app/api/swarm/tick/route.ts` | `tests/unit/agents.test.ts`, `tests/integration/orchestrator.test.ts` | `/dashboard`, `/orders` |
| **Collaborative network of specialised AI agents** | `src/agents/bus.ts`, `src/agents/orchestrator.ts`, `src/app/api/audit/route.ts` | `tests/unit/agents.test.ts`, `tests/integration/orchestrator.test.ts`, `tests/e2e/flow.spec.ts` | `/agents`, `/audit` |
