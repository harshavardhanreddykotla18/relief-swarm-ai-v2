import type { Metadata } from 'next';
import React from 'react';
import { RainLineMotif } from '@/components/RainLineMotif';

export const metadata: Metadata = {
  title: 'About & Architecture',
  description:
    'Problem-statement alignment, layered architecture, security controls, accessibility, and testing overview.',
};

export default function AboutPage(): React.JSX.Element {
  return (
    <div className="space-y-8">
      <div>
        <RainLineMotif />
        <h1 className="mt-2 text-3xl font-bold">About Setu Swarm</h1>
        <p className="mt-2 max-w-3xl text-sm text-text-secondary">
          Built for Hyderabad and Telangana monsoon flood relief, Setu Swarm pairs deterministic
          multi-agent coordination with strict security and WCAG 2.2 AA accessibility.
        </p>
      </div>

      <section aria-labelledby="alignment-heading" className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
        <h2 id="alignment-heading" className="text-xl font-bold">
          Problem-Statement Alignment
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle text-xs uppercase text-text-muted">
              <tr>
                <th scope="col" className="py-2 pr-4">Requirement Clause</th>
                <th scope="col" className="py-2 pr-4">Agent &amp; Service</th>
                <th scope="col" className="py-2 pr-4">Live Route</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              <tr>
                <td className="py-3 pr-4">Monitor weather conditions</td>
                <td className="py-3 pr-4 font-mono text-xs">weatherSentinelAgent.ts + weatherService.ts</td>
                <td className="py-3 pr-4">/weather</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Monitor vehicle locations</td>
                <td className="py-3 pr-4 font-mono text-xs">fleetTrackerAgent.ts</td>
                <td className="py-3 pr-4">/fleet</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Identify available supplies</td>
                <td className="py-3 pr-4 font-mono text-xs">supplyScoutAgent.ts</td>
                <td className="py-3 pr-4">/inventory</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Determine safe delivery routes</td>
                <td className="py-3 pr-4 font-mono text-xs">routePlannerAgent.ts (risk-weighted Dijkstra)</td>
                <td className="py-3 pr-4">/routes</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Autonomously coordinate orders &amp; deliveries</td>
                <td className="py-3 pr-4 font-mono text-xs">orderCoordinatorAgent.ts + dispatchAgent.ts + safetyAuditorAgent.ts</td>
                <td className="py-3 pr-4">/orders, /dashboard</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Collaborative network of specialised AI agents</td>
                <td className="py-3 pr-4 font-mono text-xs">bus.ts + orchestrator.ts</td>
                <td className="py-3 pr-4">/agents, /audit</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
          <h2 className="text-lg font-bold text-signal-teal">Security Controls</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-text-secondary">
            <li>Nonce-based CSP (no unsafe-inline or unsafe-eval) + HSTS + X-Frame-Options: DENY</li>
            <li>Zod `.strict()` validation on every API input and agent bus message</li>
            <li>bcrypt password hashes, HMAC-signed httpOnly SameSite=Strict cookies, CSRF &amp; RBAC</li>
            <li>SHA-256 hash-chained audit log and CSV formula-injection neutralization</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
          <h2 className="text-lg font-bold text-signal-amber">Accessibility (WCAG 2.2 AA)</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-text-secondary">
            <li>Dark, light, and high-contrast modes with colour+icon+text risk badges</li>
            <li>Mandatory accessible data-table equivalents alongside every Leaflet map</li>
            <li>Skip-to-content link, 44px+ tap targets, and `prefers-reduced-motion` support</li>
            <li>Verified with `@axe-core/playwright` across every route</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
          <h2 className="text-lg font-bold text-signal-emerald">Testing &amp; Zero-Key Mode</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-text-secondary">
            <li>Seeded Mulberry32 PRNG for deterministic agent swarm unit &amp; integration tests</li>
            <li>Open-Meteo weather with bundled offline Telangana fixture fallback</li>
            <li>Optional Gemini briefing with deterministic rule-based fallback</li>
            <li>Single-command verification: `npm run verify`</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
