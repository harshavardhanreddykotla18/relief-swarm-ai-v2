'use client';

import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

const DEMO_ACCOUNTS = [
  {
    role: 'Coordinator',
    email: 'coordinator@setuswarm.in',
    pass: 'MonsoonBridge#2026',
    note: 'Full access: run swarm ticks, create orders, dispatch convoys.',
  },
  {
    role: 'Driver',
    email: 'driver@setuswarm.in',
    pass: 'ConvoyDriver#2026',
    note: 'Field access: create relief requests and view routes.',
  },
  {
    role: 'Viewer',
    email: 'viewer@setuswarm.in',
    pass: 'ReliefViewer#2026',
    note: 'Read-only access: monitor weather, fleet, and audit log.',
  },
] as const;

/**
 * Accessible sign-in form with error linkage via aria-describedby and demo account helpers.
 */
export function LoginForm(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Sign-in failed. Please check your credentials.');
        setSubmitting(false);
        return;
      }
      window.location.href = '/dashboard';
    } catch {
      setError('Network error while signing in.');
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
      <section className="rounded-3xl border border-border-subtle bg-bg-surface p-8 shadow-glow">
        <div className="flex items-center gap-2 text-signal-teal">
          <Lock className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">RBAC Session Auth</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold">Sign in to Setu Swarm</h1>
        <p className="mt-2 text-sm text-text-secondary">
          Sessions use signed httpOnly SameSite=Strict cookies with CSRF protection.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={error ? 'login-error' : undefined}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-4 text-text-primary"
              placeholder="coordinator@setuswarm.in"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby={error ? 'login-error' : undefined}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border-subtle bg-bg-elevated px-4 text-text-primary"
            />
          </div>

          {error && (
            <div
              id="login-error"
              role="alert"
              className="rounded-xl border border-signal-coral bg-signal-coral/15 p-3 text-sm text-text-primary"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-xl bg-[var(--btn-primary-bg)] px-5 py-3 font-semibold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-border-subtle bg-bg-surface p-8">
        <div className="flex items-center gap-2 text-signal-amber">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-lg font-bold">Seeded Demo Accounts</h2>
        </div>
        <p className="mt-2 text-sm text-text-secondary">
          Select any demo role below to prefill credentials (demo environment only):
        </p>

        <div className="mt-5 space-y-3">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.email}
              type="button"
              onClick={() => {
                setEmail(acct.email);
                setPassword(acct.pass);
                setError(null);
              }}
              className="w-full min-h-[44px] rounded-2xl border border-border-subtle bg-bg-elevated p-4 text-left transition hover:border-border-strong"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-signal-teal">{acct.role}</span>
                <span className="font-mono text-xs text-text-muted">{acct.email}</span>
              </div>
              <p className="mt-1 text-xs text-text-secondary">{acct.note}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
