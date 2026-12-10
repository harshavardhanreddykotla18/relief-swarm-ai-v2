import React from 'react';

/**
 * Signature "rain-line" SVG motif for Monsoon Signal section headers.
 */
export function RainLineMotif({ className = '' }: { readonly className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 120 12"
      className={`h-3 w-28 text-signal-teal ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <line x1="2" y1="6" x2="34" y2="6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="42" y1="6" x2="54" y2="6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      <line x1="62" y1="6" x2="88" y2="6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      <circle cx="98" cy="6" r="2" fill="currentColor" />
      <circle cx="108" cy="6" r="2" fill="currentColor" opacity="0.6" />
    </svg>
  );
}
