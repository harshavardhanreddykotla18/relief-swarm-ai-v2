'use client';

import React, { useState } from 'react';
import { Route, ShieldCheck } from 'lucide-react';
import { DynamicSwarmMap } from './DynamicSwarmMap';
import { RainLineMotif } from './RainLineMotif';
import { RiskBadge } from './RiskBadge';
import type { RoadNode, SafeRoute } from '@/domain/types';

interface RoutePlanResponse {
  readonly safeRoute: SafeRoute | null;
  readonly safeError: string | null;
  readonly riskyComparisonRoute: SafeRoute | null;
}

/**
 * Interactive RoutePlanner page comparing flood-safe vs. direct risky paths
 * with full Dijkstra/risk rationale and Leaflet polyline visualization.
 */
export function RoutesClient({
  nodes,
}: {
  readonly nodes: readonly RoadNode[];
}): React.JSX.Element {
  const warehouses = nodes.filter((n) => n.kind === 'warehouse');
  const camps = nodes.filter((n) => n.kind === 'camp');

  const [originNodeId, setOriginNodeId] = useState(warehouses[0]?.id ?? 'wh-uppal');
  const [destinationNodeId, setDestinationNodeId] = useState(camps[0]?.id ?? 'camp-chaderghat');
  const [result, setResult] = useState<RoutePlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePlan = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/routes/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ originNodeId, destinationNodeId, avoidFlooded: true }),
      });
      const data = (await res.json()) as RoutePlanResponse & { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Could not plan route.');
        setResult(null);
        return;
      }
      setResult(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <RainLineMotif />
        <h1 className="mt-2 text-3xl font-bold">Safe Route Planner</h1>
        <p className="text-sm text-text-secondary">
          Computes risk-weighted Dijkstra paths avoiding flooded causeways and explains why.
        </p>
      </div>

      <form
        onSubmit={handlePlan}
        className="grid gap-4 rounded-2xl border border-border-subtle bg-bg-surface p-6 md:grid-cols-3 md:items-end"
      >
        <div>
          <label htmlFor="route-origin" className="block text-sm font-medium">
            Origin Depot / Node
          </label>
          <select
            id="route-origin"
            value={originNodeId}
            onChange={(e) => setOriginNodeId(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="route-dest" className="block text-sm font-medium">
            Destination Relief Camp
          </label>
          <select
            id="route-dest"
            value={destinationNodeId}
            onChange={(e) => setDestinationNodeId(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2.5 font-semibold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
        >
          <Route className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? 'Computing...' : 'Compute Safe Route'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-2xl border border-signal-coral bg-signal-coral/15 p-4 text-sm">
          {error}
        </div>
      )}

      <DynamicSwarmMap
        roadNodes={nodes}
        highlightRoute={result?.safeRoute ?? null}
        comparisonRoute={result?.riskyComparisonRoute ?? null}
        ariaLabel="Route comparison map showing safe teal corridor and risky dashed corridor"
      />

      {result && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-signal-teal/60 bg-bg-surface p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-signal-teal" aria-hidden="true" />
                <h2 className="text-lg font-bold">Recommended Safe Route</h2>
              </div>
              {result.safeRoute && (
                <RiskBadge
                  level={result.safeRoute.isSafe ? 'low' : 'high'}
                  score={result.safeRoute.maxEdgeRisk}
                />
              )}
            </div>
            {result.safeRoute ? (
              <div className="mt-4 space-y-3 text-sm">
                <p className="font-mono text-text-secondary">
                  {result.safeRoute.totalDistanceKm} km · ETA {result.safeRoute.estimatedMinutes} min
                </p>
                <ol className="list-decimal space-y-1.5 pl-5 text-text-primary">
                  {result.safeRoute.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="mt-3 text-sm text-signal-coral">
                {result.safeError ?? 'No flood-safe corridor currently available.'}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Direct Comparison Path</h2>
              {result.riskyComparisonRoute && (
                <RiskBadge
                  level={result.riskyComparisonRoute.isSafe ? 'low' : 'critical'}
                  score={result.riskyComparisonRoute.maxEdgeRisk}
                />
              )}
            </div>
            {result.riskyComparisonRoute ? (
              <div className="mt-4 space-y-3 text-sm">
                <p className="font-mono text-text-secondary">
                  {result.riskyComparisonRoute.totalDistanceKm} km · ETA{' '}
                  {result.riskyComparisonRoute.estimatedMinutes} min
                </p>
                <ol className="list-decimal space-y-1.5 pl-5 text-text-secondary">
                  {result.riskyComparisonRoute.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="mt-3 text-sm text-text-muted">No direct path available.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
