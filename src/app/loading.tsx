import React from 'react';

export default function Loading(): React.JSX.Element {
  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading Setu Swarm view">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-bg-elevated" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 animate-pulse rounded-2xl border border-border-subtle bg-bg-surface" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-border-subtle bg-bg-surface" />
    </div>
  );
}
