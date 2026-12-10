import type { Metadata } from 'next';
import React from 'react';
import { Bot, CheckCircle2 } from 'lucide-react';
import { RainLineMotif } from '@/components/RainLineMotif';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Agent Swarm',
  description: 'Inspect each specialised AI agent role, health, last decision, and message flow.',
};

export default async function AgentsPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();

  return (
    <div className="space-y-8">
      <div>
        <RainLineMotif />
        <h1 className="mt-2 text-3xl font-bold">Specialised AI Agent Swarm</h1>
        <p className="text-sm text-text-secondary">
          All agents communicate exclusively through the Zod-validated SwarmMessageBus.
        </p>
      </div>

      <section
        aria-labelledby="flow-diagram-heading"
        className="rounded-2xl border border-border-subtle bg-bg-surface p-6"
      >
        <h2 id="flow-diagram-heading" className="text-lg font-bold">
          Swarm Message Flow
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Deterministic tick order: WeatherSentinel → FleetTracker → SupplyScout → OrderCoordinator → RoutePlanner → SafetyAuditor → Dispatch → Orchestrator.
        </p>
        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox="0 0 880 120"
            className="h-28 min-w-[700px] w-full"
            role="img"
            aria-label="Diagram showing WeatherSentinel, FleetTracker, and SupplyScout feeding OrderCoordinator, RoutePlanner, SafetyAuditor, and Dispatch on the SwarmMessageBus"
          >
            {[
              { x: 10, label: 'WeatherSentinel' },
              { x: 135, label: 'FleetTracker' },
              { x: 260, label: 'SupplyScout' },
              { x: 385, label: 'OrderCoord' },
              { x: 510, label: 'RoutePlanner' },
              { x: 635, label: 'SafetyAuditor' },
              { x: 760, label: 'Dispatch' },
            ].map((node, idx, arr) => (
              <g key={node.label}>
                <rect
                  x={node.x}
                  y={30}
                  width={110}
                  height={52}
                  rx={12}
                  fill="var(--bg-elevated)"
                  stroke="var(--signal-teal)"
                  strokeWidth={1.5}
                />
                <text
                  x={node.x + 55}
                  y={60}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {node.label}
                </text>
                {idx < arr.length - 1 && (
                  <line
                    x1={node.x + 110}
                    y1={56}
                    x2={node.x + 135}
                    y2={56}
                    stroke="var(--signal-teal)"
                    strokeWidth={2}
                  />
                )}
              </g>
            ))}
          </svg>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {state.agentHealth.map((agent) => (
          <article
            key={agent.agent}
            className="rounded-2xl border border-border-subtle bg-bg-surface p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-signal-teal" aria-hidden="true" />
                <h2 className="font-mono text-sm font-bold">{agent.agent}</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-signal-emerald/60 bg-signal-emerald/15 px-2.5 py-0.5 text-xs font-semibold">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                {agent.status}
              </span>
            </div>
            <p className="mt-2 text-xs text-text-secondary">{agent.role}</p>
            <p className="mt-3 rounded-xl bg-bg-elevated p-2.5 text-xs font-medium text-text-primary">
              {agent.lastDecision}
            </p>
            <p className="mt-2 font-mono text-[11px] text-text-muted">
              Messages processed: {agent.messagesProcessed}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
