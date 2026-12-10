'use client';

import React, { useState } from 'react';
import { Fuel, Truck } from 'lucide-react';
import { AccessibleLocationTable } from './AccessibleLocationTable';
import { DynamicSwarmMap } from './DynamicSwarmMap';
import { RainLineMotif } from './RainLineMotif';
import type { Vehicle, VehicleStatus } from '@/domain/types';

const STATUS_FILTERS: readonly ('all' | VehicleStatus)[] = [
  'all',
  'available',
  'en_route',
  'maintenance',
  'stranded',
];

/**
 * Interactive FleetTracker page with status filters, vehicle cards, and live GPS map.
 */
export function FleetClient({
  initialVehicles,
}: {
  readonly initialVehicles: readonly Vehicle[];
}): React.JSX.Element {
  const [filter, setFilter] = useState<'all' | VehicleStatus>('all');
  const filtered =
    filter === 'all'
      ? initialVehicles
      : initialVehicles.filter((v) => v.status === filter);

  return (
    <div className="space-y-8">
      <div>
        <RainLineMotif />
        <h1 className="mt-2 text-3xl font-bold">Fleet &amp; Live Vehicle Locations</h1>
        <p className="text-sm text-text-secondary">
          Monitored by FleetTracker with simulated GPS coordinates, capacity, and fuel reserves.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter vehicles by status">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            aria-pressed={filter === status}
            className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-medium capitalize ${
              filter === status
                ? 'border-signal-teal bg-signal-teal text-[#0B1026]'
                : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-strong'
            }`}
          >
            {status.replace('_', ' ')}
          </button>
        ))}
      </div>

      <DynamicSwarmMap
        vehicles={filtered}
        ariaLabel="Live GPS positions of Telangana relief fleet vehicles"
      />

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-border-subtle bg-bg-surface p-6 text-sm text-text-secondary">
          No vehicles match the selected status filter.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((veh) => (
            <article
              key={veh.id}
              className="rounded-2xl border border-border-subtle bg-bg-surface p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-signal-teal" aria-hidden="true" />
                  <h2 className="font-bold">{veh.callsign}</h2>
                </div>
                <span className="rounded-full border border-border-subtle bg-bg-elevated px-3 py-1 text-xs font-semibold capitalize">
                  {veh.status.replace('_', ' ')}
                </span>
              </div>
              <p className="mt-2 text-sm text-text-secondary">
                Type: {veh.type.replace('_', ' ')} · Driver: {veh.driverName}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs font-mono text-text-muted">
                <span>Cap: {veh.capacityKg} kg</span>
                <span className="inline-flex items-center gap-1">
                  <Fuel className="h-3.5 w-3.5 text-signal-amber" aria-hidden="true" />
                  Fuel {veh.fuelPct}%
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      <AccessibleLocationTable vehicles={filtered} />
    </div>
  );
}
