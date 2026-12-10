'use client';

import dynamic from 'next/dynamic';

export const DynamicSwarmMap = dynamic(
  () => import('./SwarmMap').then((mod) => mod.SwarmMap),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-live="polite"
        className="flex h-[360px] w-full items-center justify-center rounded-2xl border border-border-subtle bg-bg-elevated text-sm text-text-muted"
      >
        Loading Telangana relief map...
      </div>
    ),
  },
);
