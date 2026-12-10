'use client';

import React, { useState } from 'react';
import { CloudRain, RefreshCw } from 'lucide-react';
import { RainLineMotif } from './RainLineMotif';
import { RiskBadge } from './RiskBadge';
import type { DistrictWeather } from '@/domain/types';

/**
 * Interactive WeatherSentinel view with district risk table, alerts, and live Open-Meteo refresh.
 */
export function WeatherClient({
  initialWeather,
}: {
  readonly initialWeather: readonly DistrictWeather[];
}): React.JSX.Element {
  const [weather, setWeather] = useState<readonly DistrictWeather[]>(initialWeather);
  const [loading, setLoading] = useState(false);

  const refreshWeather = async (): Promise<void> => {
    setLoading(true);
    try {
      const res = await fetch('/api/weather');
      if (res.ok) {
        const data = (await res.json()) as { weather: readonly DistrictWeather[] };
        setWeather(data.weather);
      }
    } finally {
      setLoading(false);
    }
  };

  const alerts = weather.filter((w) => w.riskLevel === 'high' || w.riskLevel === 'critical');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <RainLineMotif />
          <h1 className="mt-2 text-3xl font-bold">Weather &amp; Flood Risk Monitor</h1>
          <p className="text-sm text-text-secondary">
            Monitored by WeatherSentinel using Open-Meteo with offline Telangana fixture fallback.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshWeather}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{loading ? 'Refreshing...' : 'Sync Weather'}</span>
        </button>
      </div>

      <section aria-label="Active monsoon alerts" aria-live="polite" className="space-y-3">
        <h2 className="text-lg font-bold">Active Monsoon Alerts ({alerts.length})</h2>
        {alerts.length === 0 ? (
          <p className="rounded-2xl border border-border-subtle bg-bg-surface p-4 text-sm text-text-secondary">
            No districts are currently above high-risk flood thresholds.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {alerts.map((d) => (
              <div
                key={d.districtId}
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-signal-coral/60 bg-signal-coral/10 p-4"
              >
                <CloudRain className="mt-0.5 h-5 w-5 shrink-0 text-signal-coral" aria-hidden="true" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{d.districtName}</span>
                    <RiskBadge level={d.riskLevel} score={d.riskScore} />
                  </div>
                  <p className="mt-1 text-sm text-text-secondary">{d.alertMessage}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="district-table-heading">
        <h2 id="district-table-heading" className="mb-3 text-lg font-bold">
          District Telemetry Table
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle bg-bg-elevated text-xs uppercase text-text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">District</th>
                <th scope="col" className="px-4 py-3">Rainfall</th>
                <th scope="col" className="px-4 py-3">Water Level</th>
                <th scope="col" className="px-4 py-3">Wind</th>
                <th scope="col" className="px-4 py-3">Risk</th>
                <th scope="col" className="px-4 py-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {weather.map((d) => (
                <tr key={d.districtId}>
                  <td className="px-4 py-3 font-semibold">{d.districtName}</td>
                  <td className="px-4 py-3 font-mono">{d.rainfallMmPerHr} mm/hr</td>
                  <td className="px-4 py-3 font-mono">{d.waterLevelCm} cm</td>
                  <td className="px-4 py-3 font-mono">{d.windSpeedKmh} km/h</td>
                  <td className="px-4 py-3">
                    <RiskBadge level={d.riskLevel} score={d.riskScore} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-text-muted">{d.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
