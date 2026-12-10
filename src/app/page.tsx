import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import {
  Activity,
  ArrowRight,
  CloudRain,
  Package,
  Route,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { RainLineMotif } from '@/components/RainLineMotif';
import { RiskBadge } from '@/components/RiskBadge';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mission & Live Status',
  description:
    'Setu Swarm coordinates essential monsoon flood-relief supplies across Hyderabad and Telangana via collaborative AI agents.',
};

const SWARM_STEPS = [
  {
    title: '1. Weather & Fleet Sensing',
    body: 'WeatherSentinel tracks Telangana monsoon rainfall while FleetTracker monitors amphibious trucks, 4x4 vans, and ambulances.',
    Icon: CloudRain,
  },
  {
    title: '2. Supply & Order Triage',
    body: 'SupplyScout audits depot stock and OrderCoordinator ranks camp needs by urgency, population, and vulnerability.',
    Icon: Package,
  },
  {
    title: '3. Safe Routing & Safety Veto',
    body: 'RoutePlanner avoids flooded causeways via risk-weighted Dijkstra, and SafetyAuditor independently vetoes unsafe runs.',
    Icon: ShieldCheck,
  },
] as const;

export default async function HomePage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  const highRiskCount = state.weather.filter(
    (w) => w.riskLevel === 'high' || w.riskLevel === 'critical',
  ).length;
  const readyVehicles = state.vehicles.filter((v) => v.status === 'available').length;
  const activeOrders = state.orders.filter((o) => o.status !== 'delivered').length;

  return (
    <div className="space-y-12">
      <section className="rounded-3xl border border-border-subtle bg-bg-surface p-8 shadow-glow sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-signal-teal/50 bg-signal-teal/15 px-3.5 py-1.5 text-xs font-semibold text-signal-teal">
            <Activity className="h-4 w-4 agent-pulse" aria-hidden="true" />
            <span>Monsoon Signal · Swarm Tick #{state.tick}</span>
          </div>
          <RiskBadge level={highRiskCount > 0 ? 'high' : 'low'} />
        </div>

        <h1 className="mt-6 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
          Bridging Flooded Roads to Deliver Essential Relief Faster.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-text-secondary sm:text-lg">
          Setu Swarm coordinates water, food kits, medicine, blankets, and fuel from Telangana
          warehouses to flood-affected relief camps through a collaborative network of 7 specialised
          AI agents.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-6 py-3 text-base font-semibold text-[var(--btn-primary-text)] hover:opacity-90"
          >
            <span>Open Command Center</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/routes"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-bg-elevated px-5 py-3 text-sm font-semibold text-text-primary hover:border-border-strong"
          >
            <Route className="h-4 w-4 text-signal-teal" aria-hidden="true" />
            <span>Plan Safe Route</span>
          </Link>
        </div>
      </section>

      <section aria-labelledby="live-summary-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="live-summary-heading" className="text-xl font-bold">
            Live Telangana Flood-Relief Snapshot
          </h2>
          <RainLineMotif />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/weather"
            className="rounded-2xl border border-border-subtle bg-bg-surface p-5 transition hover:border-border-strong"
          >
            <p className="text-sm text-text-muted">High-Risk Districts</p>
            <p className="mt-2 text-3xl font-bold text-signal-amber">{highRiskCount} / {state.weather.length}</p>
            <p className="mt-1 text-xs text-text-secondary">View monsoon alerts →</p>
          </Link>

          <Link
            href="/fleet"
            className="rounded-2xl border border-border-subtle bg-bg-surface p-5 transition hover:border-border-strong"
          >
            <p className="text-sm text-text-muted">Vehicles Ready</p>
            <p className="mt-2 text-3xl font-bold text-signal-teal">{readyVehicles} / {state.vehicles.length}</p>
            <p className="mt-1 text-xs text-text-secondary">Inspect GPS fleet →</p>
          </Link>

          <Link
            href="/orders"
            className="rounded-2xl border border-border-subtle bg-bg-surface p-5 transition hover:border-border-strong"
          >
            <p className="text-sm text-text-muted">Active Relief Orders</p>
            <p className="mt-2 text-3xl font-bold text-text-primary">{activeOrders}</p>
            <p className="mt-1 text-xs text-text-secondary">Manage camp triage →</p>
          </Link>

          <Link
            href="/agents"
            className="rounded-2xl border border-border-subtle bg-bg-surface p-5 transition hover:border-border-strong"
          >
            <p className="text-sm text-text-muted">Autonomous Agents</p>
            <p className="mt-2 text-3xl font-bold text-signal-emerald">7 Active</p>
            <p className="mt-1 text-xs text-text-secondary">Inspect swarm bus →</p>
          </Link>
        </div>
      </section>

      <section aria-labelledby="how-swarm-works-heading">
        <h2 id="how-swarm-works-heading" className="text-xl font-bold">
          How the Specialised Agent Swarm Works
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {SWARM_STEPS.map(({ title, body, Icon }) => (
            <article
              key={title}
              className="rounded-2xl border border-border-subtle bg-bg-surface p-6"
            >
              <Icon className="h-7 w-7 text-signal-teal" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-bg-elevated p-6">
        <div className="flex items-center gap-3">
          <Truck className="h-6 w-6 text-signal-teal" aria-hidden="true" />
          <div>
            <h2 className="font-semibold">Evaluator &amp; Coordinator Access</h2>
            <p className="text-sm text-text-secondary">
              Sign in with seeded demo roles to run swarm ticks or create relief orders.
            </p>
          </div>
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center rounded-xl border border-border-strong bg-bg-surface px-5 py-2.5 text-sm font-semibold text-text-primary hover:bg-signal-teal hover:text-[#0B1026]"
        >
          Go to Sign In
        </Link>
      </section>
    </div>
  );
}
