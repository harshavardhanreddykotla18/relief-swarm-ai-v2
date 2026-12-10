import type { Metadata } from 'next';
import React from 'react';
import { Package } from 'lucide-react';
import { evaluateWarehouseSupplies } from '@/agents/supplyScoutAgent';
import { RainLineMotif } from '@/components/RainLineMotif';
import { RiskBadge } from '@/components/RiskBadge';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Supplies & Inventory',
  description: 'Essential relief supplies across Telangana warehouses, safety thresholds, and shortage warnings.',
};

export default async function InventoryPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  const scout = evaluateWarehouseSupplies(state.warehouses);

  return (
    <div className="space-y-8">
      <div>
        <RainLineMotif />
        <h1 className="mt-2 text-3xl font-bold">Warehouse Supplies &amp; Shortages</h1>
        <p className="text-sm text-text-secondary">
          Audited by SupplyScout across {state.warehouses.length} regional depots.
        </p>
      </div>

      <section aria-labelledby="shortage-heading" className="space-y-3">
        <h2 id="shortage-heading" className="text-lg font-bold">
          Shortage Warnings ({scout.shortages.length})
        </h2>
        {scout.shortages.length === 0 ? (
          <p className="rounded-2xl border border-border-subtle bg-bg-surface p-4 text-sm text-text-secondary">
            All depots are above minimum safety thresholds.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {scout.shortages.map((s) => (
              <div
                key={`${s.warehouseId}-${s.category}`}
                className="rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold capitalize">{s.category.replace('_', ' ')}</span>
                  <RiskBadge level={s.severity === 'critical' ? 'critical' : 'high'} />
                </div>
                <p className="mt-1 text-sm text-text-secondary">{s.warehouseName}</p>
                <p className="mt-2 font-mono text-xs">
                  Stock: {s.quantity} / Min threshold: {s.minThreshold}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="space-y-6">
        {state.warehouses.map((wh) => (
          <section
            key={wh.id}
            aria-labelledby={`wh-${wh.id}`}
            className="rounded-2xl border border-border-subtle bg-bg-surface p-6"
          >
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-signal-teal" aria-hidden="true" />
              <h2 id={`wh-${wh.id}`} className="text-lg font-bold">
                {wh.name}
              </h2>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-subtle text-xs uppercase text-text-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-4">Category</th>
                    <th scope="col" className="py-2 pr-4">Available</th>
                    <th scope="col" className="py-2 pr-4">Min Threshold</th>
                    <th scope="col" className="py-2 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {wh.inventory.map((item) => {
                    const isLow = item.quantity <= item.minThreshold;
                    return (
                      <tr key={item.category}>
                        <td className="py-3 pr-4 font-medium capitalize">
                          {item.category.replace('_', ' ')}
                        </td>
                        <td className="py-3 pr-4 font-mono">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3 pr-4 font-mono text-text-muted">
                          {item.minThreshold} {item.unit}
                        </td>
                        <td className="py-3 pr-4">
                          <RiskBadge level={isLow ? 'high' : 'low'} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
