import React from 'react';
import type { ReliefCamp, Vehicle, Warehouse } from '@/domain/types';

interface AccessibleLocationTableProps {
  readonly warehouses?: readonly Warehouse[];
  readonly camps?: readonly ReliefCamp[];
  readonly vehicles?: readonly Vehicle[];
}

/**
 * Mandatory accessible data-table equivalent for the Leaflet map,
 * ensuring screen-reader and keyboard users have full spatial & status parity.
 */
export function AccessibleLocationTable({
  warehouses = [],
  camps = [],
  vehicles = [],
}: AccessibleLocationTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Map data equivalent listing warehouses, relief camps, and vehicles with coordinates and status
        </caption>
        <thead className="border-b border-border-subtle bg-bg-elevated text-xs uppercase text-text-muted">
          <tr>
            <th scope="col" className="px-4 py-3">Type</th>
            <th scope="col" className="px-4 py-3">Name / Callsign</th>
            <th scope="col" className="px-4 py-3">Coordinates</th>
            <th scope="col" className="px-4 py-3">Status / Detail</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {warehouses.map((wh) => (
            <tr key={wh.id}>
              <td className="px-4 py-3 font-medium text-signal-teal">Warehouse</td>
              <td className="px-4 py-3 font-semibold">{wh.name}</td>
              <td className="px-4 py-3 font-mono text-xs">
                {wh.coordinates.lat.toFixed(4)}, {wh.coordinates.lng.toFixed(4)}
              </td>
              <td className="px-4 py-3 text-text-secondary">
                {wh.inventory.length} supply categories stocked
              </td>
            </tr>
          ))}
          {camps.map((camp) => (
            <tr key={camp.id}>
              <td className="px-4 py-3 font-medium text-signal-coral">Relief Camp</td>
              <td className="px-4 py-3 font-semibold">{camp.name}</td>
              <td className="px-4 py-3 font-mono text-xs">
                {camp.coordinates.lat.toFixed(4)}, {camp.coordinates.lng.toFixed(4)}
              </td>
              <td className="px-4 py-3 text-text-secondary">
                {camp.population} people ({camp.urgencyLevel} urgency)
              </td>
            </tr>
          ))}
          {vehicles.map((veh) => (
            <tr key={veh.id}>
              <td className="px-4 py-3 font-medium text-signal-amber">Vehicle</td>
              <td className="px-4 py-3 font-semibold">{veh.callsign}</td>
              <td className="px-4 py-3 font-mono text-xs">
                {veh.coordinates.lat.toFixed(4)}, {veh.coordinates.lng.toFixed(4)}
              </td>
              <td className="px-4 py-3 text-text-secondary">
                {veh.status.replace('_', ' ')} · Fuel {veh.fuelPct}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
