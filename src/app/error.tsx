'use client';

import React from 'react';
import { AlertOctagon } from 'lucide-react';

export default function GlobalError({
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}): React.JSX.Element {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center rounded-3xl border border-signal-coral/60 bg-bg-surface p-10 text-center">
      <AlertOctagon className="h-12 w-12 text-signal-coral" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-text-secondary">
        An unexpected error occurred while loading this view. Your swarm data remains intact.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 min-h-[44px] rounded-xl bg-[var(--btn-primary-bg)] px-6 py-3 font-semibold text-[var(--btn-primary-text)]"
      >
        Try again
      </button>
    </section>
  );
}
