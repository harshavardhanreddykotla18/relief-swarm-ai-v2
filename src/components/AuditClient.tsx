'use client';

import React, { useState } from 'react';
import { Download, ShieldCheck, ShieldAlert } from 'lucide-react';
import { RainLineMotif } from './RainLineMotif';
import type { AgentDecisionRecord, AgentName } from '@/domain/types';

const AGENT_OPTIONS: readonly ('all' | AgentName)[] = [
  'all',
  'weatherSentinel',
  'fleetTracker',
  'supplyScout',
  'routePlanner',
  'orderCoordinator',
  'dispatch',
  'safetyAuditor',
  'orchestrator',
];

/**
 * Interactive Audit Log viewer with agent filtering, SHA-256 chain verification badge,
 * and formula-safe CSV export.
 */
export function AuditClient({
  entries,
  chainValid,
}: {
  readonly entries: readonly AgentDecisionRecord[];
  readonly chainValid: boolean;
}): React.JSX.Element {
  const [agentFilter, setAgentFilter] = useState<'all' | AgentName>('all');
  const filtered =
    agentFilter === 'all' ? entries : entries.filter((e) => e.agent === agentFilter);

  const exportUrl =
    agentFilter === 'all'
      ? '/api/audit?format=csv'
      : `/api/audit?format=csv&agent=${encodeURIComponent(agentFilter)}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <RainLineMotif />
          <h1 className="mt-2 text-3xl font-bold">Immutable Decision Audit Log</h1>
          <p className="text-sm text-text-secondary">
            Every agent decision is SHA-256 hash-chained for tamper-evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold ${
              chainValid
                ? 'border-signal-emerald/60 bg-signal-emerald/15'
                : 'border-signal-coral bg-signal-coral/20'
            }`}
          >
            {chainValid ? (
              <ShieldCheck className="h-4 w-4 text-signal-emerald" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-signal-coral" aria-hidden="true" />
            )}
            <span>{chainValid ? 'Hash Chain Verified' : 'Chain Mismatch Detected'}</span>
          </span>

          <a
            href={exportUrl}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)] hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="audit-agent-filter" className="text-sm font-medium">
          Filter by agent:
        </label>
        <select
          id="audit-agent-filter"
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value as 'all' | AgentName)}
          className="min-h-[44px] rounded-xl border border-border-subtle bg-bg-surface px-4 text-sm text-text-primary"
        >
          {AGENT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-border-subtle bg-bg-surface p-6 text-sm text-text-secondary">
          No audit entries recorded yet. Run a swarm tick on the Command Center to populate decisions.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle bg-bg-elevated text-xs uppercase text-text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Tick</th>
                <th scope="col" className="px-4 py-3">Agent</th>
                <th scope="col" className="px-4 py-3">Decision</th>
                <th scope="col" className="px-4 py-3">Rationale</th>
                <th scope="col" className="px-4 py-3">Hash (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {[...filtered].reverse().map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 font-mono text-xs">#{entry.tick}</td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-signal-teal">
                    {entry.agent}
                  </td>
                  <td className="px-4 py-3 font-medium">{entry.decision}</td>
                  <td className="px-4 py-3 text-xs text-text-secondary">{entry.rationale}</td>
                  <td className="px-4 py-3 font-mono text-xs text-text-muted">
                    {entry.hash.slice(0, 12)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
