'use client';

import React, { useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { RainLineMotif } from './RainLineMotif';
import { RiskBadge } from './RiskBadge';
import type { ReliefCamp, ReliefOrder, RiskLevel } from '@/domain/types';

function readCookie(name: string): string {
  const match = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
}

/**
 * Interactive Relief Orders page: create new orders (with idempotency key and CSRF),
 * view triage priority scores, and inspect delivery status timelines.
 */
export function OrdersClient({
  initialOrders,
  camps,
}: {
  readonly initialOrders: readonly ReliefOrder[];
  readonly camps: readonly ReliefCamp[];
}): React.JSX.Element {
  const [orders, setOrders] = useState<readonly ReliefOrder[]>(initialOrders);
  const [campId, setCampId] = useState(camps[0]?.id ?? 'camp-chaderghat');
  const [urgency, setUrgency] = useState<RiskLevel>('high');
  const [water, setWater] = useState(100);
  const [foodKits, setFoodKits] = useState(80);
  const [medicine, setMedicine] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const csrf = readCookie('setu_csrf');
      const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrf,
          'idempotency-key': idempotencyKey,
        },
        body: JSON.stringify({
          campId,
          urgency,
          items: { water, food_kits: foodKits, medicine },
        }),
      });
      const data = (await res.json()) as { order?: ReliefOrder; error?: string };
      if (!res.ok || !data.order) {
        setError(data.error ?? 'Sign in as a Coordinator or Driver to create relief orders.');
        return;
      }
      setOrders((prev) => [data.order!, ...prev]);
      setSuccess(`Created relief order ${data.order.id} (priority score ${data.order.priorityScore}).`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <RainLineMotif />
        <h1 className="mt-2 text-3xl font-bold">Relief Orders &amp; Triage</h1>
        <p className="text-sm text-text-secondary">
          Orders are prioritised by OrderCoordinator and dispatched via DispatchAgent + SafetyAuditor.
        </p>
      </div>

      <section aria-labelledby="create-order-heading" className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
        <h2 id="create-order-heading" className="text-lg font-bold">
          Create Relief Order
        </h2>

        <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div>
            <label htmlFor="order-camp" className="block text-sm font-medium">
              Relief Camp
            </label>
            <select
              id="order-camp"
              value={campId}
              onChange={(e) => setCampId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
            >
              {camps.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="order-urgency" className="block text-sm font-medium">
              Urgency
            </label>
            <select
              id="order-urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as RiskLevel)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
            >
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label htmlFor="order-water" className="block text-sm font-medium">
              Water (cases)
            </label>
            <input
              id="order-water"
              type="number"
              min={0}
              max={10000}
              value={water}
              onChange={(e) => setWater(Number(e.target.value))}
              aria-describedby={error ? 'order-error' : undefined}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="order-food" className="block text-sm font-medium">
              Food Kits
            </label>
            <input
              id="order-food"
              type="number"
              min={0}
              max={10000}
              value={foodKits}
              onChange={(e) => setFoodKits(Number(e.target.value))}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="order-med" className="block text-sm font-medium">
              Medicine (packs)
            </label>
            <input
              id="order-med"
              type="number"
              min={0}
              max={5000}
              value={medicine}
              onChange={(e) => setMedicine(Number(e.target.value))}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-3 text-text-primary"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-5">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-6 py-2.5 font-semibold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Submitting...' : 'Submit Relief Order'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div id="order-error" role="alert" className="mt-4 rounded-xl border border-signal-coral bg-signal-coral/15 p-3 text-sm">
            {error}
          </div>
        )}
        {success && (
          <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-signal-teal bg-signal-teal/15 p-3 text-sm">
            {success}
          </div>
        )}
      </section>

      <section aria-labelledby="orders-list-heading" className="space-y-3">
        <h2 id="orders-list-heading" className="text-lg font-bold">
          Prioritised Order Queue ({orders.length})
        </h2>
        <div className="space-y-3">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-border-subtle bg-bg-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold">{order.campName}</h3>
                  <p className="font-mono text-xs text-text-muted">
                    {order.id} · Status: <span className="text-text-primary">{order.status}</span>
                    {order.assignedVehicleId ? ` · Vehicle: ${order.assignedVehicleId}` : ''}
                  </p>
                </div>
                <RiskBadge level={order.urgency} score={order.priorityScore} />
              </div>
              {order.route && (
                <p className="mt-2 text-xs text-text-secondary">
                  Safe Route: {order.route.pathNodeIds.join(' → ')} ({order.route.totalDistanceKm} km,
                  ETA {order.route.estimatedMinutes} min)
                </p>
              )}
              {order.vetoReason && (
                <p className="mt-2 text-xs text-signal-coral">{order.vetoReason}</p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
