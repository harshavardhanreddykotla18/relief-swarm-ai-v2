import React from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFound(): React.JSX.Element {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center rounded-3xl border border-border-subtle bg-bg-surface p-10 text-center shadow-glow">
      <Compass className="h-12 w-12 text-signal-amber" aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-bold">404 — Route Not Found</h1>
      <p className="mt-3 text-text-secondary">
        The relief sector or page you requested could not be located on the Monsoon Signal grid.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--btn-primary-bg)] px-6 py-3 font-semibold text-[var(--btn-primary-text)] hover:opacity-90"
      >
        Return to Setu Swarm Home
      </Link>
    </section>
  );
}
