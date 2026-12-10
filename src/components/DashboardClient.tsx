'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, CloudLightning, Play, Sparkles } from 'lucide-react';
import { AccessibleLocationTable } from './AccessibleLocationTable';
import { DynamicSwarmMap } from './DynamicSwarmMap';
import { RainLineMotif } from './RainLineMotif';
import { RiskBadge } from './RiskBadge';
import type { BriefingOutput } from '@/domain/schemas';
import type { SwarmState } from '@/domain/types';

function readCookie(name: string): string {
  const match = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
}

/**
 * Interactive Command Center for Setu Swarm.
 * Displays KPIs, live map + accessible table, active deliveries, and agent feed.
 */
export function DashboardClient({
  initialState,
}: {
  readonly initialState: SwarmState;
}): React.JSX.Element {
  const [state, setState] = useState<SwarmState>(initialState);
  const [briefing, setBriefing] = useState<BriefingOutput | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [autoSync, setAutoSync] = useState(false);

  useEffect(() => {
    if (!autoSync) return;
    const timer = window.setInterval(() => {
      fetch('/api/swarm/state')
        .then((res) => (res.ok ? res.json() : null))
        .then((next: SwarmState | null) => {
          if (next) setState(next);
        })
        .catch(() => {});
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [autoSync]);

  const runTick = async (simulateWeatherSpike: boolean): Promise<void> => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const csrf = readCookie('setu_csrf');
      const res = await fetch('/api/swarm/tick', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrf,
        },
        body: JSON.stringify({ simulateWeatherSpike }),
      });
      if (res.status === 401 || res.status === 403) {
        setStatusMessage('Sign in as a Coordinator to run autonomous swarm ticks.');
        return;
      }
      if (!res.ok) {
        setStatusMessage('Could not execute swarm tick.');
        return;
      }
      const next = (await res.json()) as SwarmState;
      setState(next);
      setStatusMessage(
        simulateWeatherSpike
          ? `Swarm tick #${next.tick} completed with monsoon spike simulation.`
          : `Swarm tick #${next.tick} completed.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const fetchBriefing = async (): Promise<void> => {
    setBusy(true);
    try {
      const res = await fetch('/api/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        setBriefing((await res.json()) as BriefingOutput);
      }
    } finally {
      setBusy(false);
    }
  };

  const activeDeliveries = state.orders.filter(
    (o) => o.status === 'dispatched' || o.status === 'in_transit' || o.status === 'rerouted',
  );
  const highRiskDistricts = state.weather.filter(
    (w) => w.riskLevel === 'high' || w.riskLevel === 'critical',
  );
  const recentAudit = [...state.auditLog].slice(-6).reverse();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <RainLineMotif />
          <h1 className="mt-2 text-3xl font-bold">Command Center</h1>
          <p className="text-sm text-text-secondary">
            Swarm Tick #{state.tick} · Last updated {new Date(state.lastUpdated).toLocaleTimeString()}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => runTick(false)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Run Swarm Tick</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runTick(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-signal-amber/60 bg-bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary hover:border-signal-amber disabled:opacity-60"
          >
            <CloudLightning className="h-4 w-4 text-signal-amber" aria-hidden="true" />
            <span>Simulate Monsoon Spike</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={fetchBriefing}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-bg-elevated px-4 py-2.5 text-sm font-semibold text-text-primary hover:border-border-strong disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 text-signal-teal" aria-hidden="true" />
            <span>Situation Briefing</span>
          </button>
          <button
            type="button"
            aria-pressed={autoSync}
            onClick={() => setAutoSync((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary hover:border-border-strong"
          >
            <span>{autoSync ? 'Auto-Sync: On' : 'Auto-Sync: Off'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-signal-teal/60 bg-signal-teal/15 px-4 py-3 text-sm font-medium"
        >
          {statusMessage}
        </div>
      )}

      {briefing && (
        <section
          aria-label="Situation briefing"
          className="rounded-2xl border border-border-strong bg-bg-surface p-5 shadow-glow"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-signal-teal">AI Situation Briefing</h2>
            <span className="font-mono text-xs text-text-muted">Source: {briefing.source}</span>
          </div>
          <p className="mt-2 text-sm text-text-primary">{briefing.summary}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-text-secondary">
            {briefing.topActions.map((act) => (
              <li key={act}>{act}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Key operational metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
          <p className="text-sm text-text-muted">High-Risk Districts</p>
          <p className="mt-2 text-3xl font-bold text-signal-amber">{highRiskDistricts.length}</p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
          <p className="text-sm text-text-muted">Active Deliveries</p>
          <p className="mt-2 text-3xl font-bold text-signal-teal">{activeDeliveries.length}</p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
          <p className="text-sm text-text-muted">Available Vehicles</p>
          <p className="mt-2 text-3xl font-bold text-signal-emerald">
            {state.vehicles.filter((v) => v.status === 'available').length}
          </p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
          <p className="text-sm text-text-muted">Audit Decisions</p>
          <p className="mt-2 text-3xl font-bold text-text-primary">{state.auditLog.length}</p>
        </div>
      </section>

      <section aria-labelledby="map-heading" className="space-y-4">
        <h2 id="map-heading" className="text-xl font-bold">
          Telangana Relief Grid Map
        </h2>
        <DynamicSwarmMap
          warehouses={state.warehouses}
          camps={state.camps}
          vehicles={state.vehicles}
          roadNodes={state.roadNodes}
          highlightRoute={activeDeliveries[0]?.route ?? null}
          ariaLabel="Interactive map of Telangana warehouses, relief camps, and rescue vehicles"
        />
        <AccessibleLocationTable
          warehouses={state.warehouses}
          camps={state.camps}
          vehicles={state.vehicles}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="deliveries-heading" className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 id="deliveries-heading" className="text-lg font-bold">
              Active Deliveries &amp; Orders
            </h2>
            <Link href="/orders" className="text-sm font-medium text-signal-teal hover:underline">
              Manage orders →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {state.orders.slice(0, 5).map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-elevated p-4"
              >
                <div>
                  <p className="font-semibold">{order.campName}</p>
                  <p className="text-xs text-text-muted">
                    {order.id} · Status: <span className="font-semibold text-text-primary">{order.status}</span>
                    {order.assignedVehicleId ? ` · Vehicle ${order.assignedVehicleId}` : ''}
                  </p>
                </div>
                <RiskBadge level={order.urgency} score={order.priorityScore} />
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="agent-feed-heading"
          aria-live="polite"
          className="rounded-2xl border border-border-subtle bg-bg-surface p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-signal-teal agent-pulse" aria-hidden="true" />
              <h2 id="agent-feed-heading" className="text-lg font-bold">
                Live Agent Feed
              </h2>
            </div>
            <Link href="/audit" className="text-sm font-medium text-signal-teal hover:underline">
              Full audit log →
            </Link>
          </div>
          {recentAudit.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">
              No ticks executed yet. Click &ldquo;Run Swarm Tick&rdquo; to watch all 7 agents coordinate.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {recentAudit.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-border-subtle bg-bg-elevated p-3 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-signal-teal">
                      {entry.agent}
                    </span>
                    <span className="font-mono text-xs text-text-muted">Tick #{entry.tick}</span>
                  </div>
                  <p className="mt-1 font-medium">{entry.decision}</p>
                  <p className="mt-0.5 text-xs text-text-secondary">{entry.rationale}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
