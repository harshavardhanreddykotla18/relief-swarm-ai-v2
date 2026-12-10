'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Contrast, LogIn, LogOut, Menu, Moon, Radio, Sun, X } from 'lucide-react';
import type { AuthUser } from '@/services/authService';
import { useTheme } from './ThemeProvider';
import { RainLineMotif } from './RainLineMotif';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/weather', label: 'Weather' },
  { href: '/fleet', label: 'Fleet' },
  { href: '/inventory', label: 'Supplies' },
  { href: '/routes', label: 'Routes' },
  { href: '/orders', label: 'Orders' },
  { href: '/agents', label: 'Swarm' },
  { href: '/audit', label: 'Audit' },
  { href: '/about', label: 'About' },
] as const;

/**
 * Shared accessible application shell with skip-to-content link, responsive nav,
 * theme/high-contrast toggles, auth indicator, and footer.
 */
export function SiteShell({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  const pathname = usePathname();
  const { theme, contrast, toggleTheme, toggleContrast } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [csrfToken, setCsrfToken] = useState<string>('');

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: AuthUser | null; csrfToken?: string } | null) => {
        if (!active || !data) return;
        setUser(data.user ?? null);
        if (data.csrfToken) setCsrfToken(data.csrfToken);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async (): Promise<void> => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
    });
    setUser(null);
    window.location.href = '/';
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border-subtle bg-bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-2 py-1 font-bold tracking-tight text-text-primary hover:text-signal-teal"
            >
              <Radio className="h-6 w-6 text-signal-teal agent-pulse" aria-hidden="true" />
              <span className="text-lg">Setu Swarm</span>
            </Link>
            <RainLineMotif className="hidden lg:block" />
          </div>

          <nav aria-label="Primary navigation" className="hidden xl:flex xl:items-center xl:gap-1">
            {NAV_LINKS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-signal-teal/20 text-signal-teal border border-signal-teal/50'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border-subtle bg-bg-elevated px-3 text-sm font-medium text-text-primary hover:border-border-strong"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleContrast}
              aria-pressed={contrast === 'high'}
              aria-label="Toggle high-contrast mode"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border-subtle bg-bg-elevated px-3 text-sm font-medium text-text-primary hover:border-border-strong"
            >
              <Contrast className="h-4 w-4" aria-hidden="true" />
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-bg-elevated px-3 text-sm font-medium text-text-primary hover:border-signal-coral"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{user.role}</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2 text-sm font-semibold text-[var(--btn-primary-text)] hover:opacity-90"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border-subtle bg-bg-elevated xl:hidden"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border-subtle bg-bg-surface px-4 py-3 xl:hidden"
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NAV_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`min-h-[44px] rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-signal-teal/20 text-signal-teal border border-signal-teal/50'
                        : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-border-subtle bg-bg-surface py-6 text-sm text-text-muted">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-semibold text-text-primary">Setu Swarm — Monsoon Signal</p>
            <p>Hyderabad &amp; Telangana Flood-Relief Coordination Platform (Zero-Key Ready)</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/about" className="min-h-[44px] inline-flex items-center hover:text-signal-teal">
              Architecture &amp; Alignment
            </Link>
            <Link href="/audit" className="min-h-[44px] inline-flex items-center hover:text-signal-teal">
              Tamper-Evident Audit
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
