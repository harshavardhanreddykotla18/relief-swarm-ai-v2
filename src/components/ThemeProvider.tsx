'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type ThemeMode = 'dark' | 'light';
type ContrastMode = 'standard' | 'high';

interface ThemeContextValue {
  readonly theme: ThemeMode;
  readonly contrast: ContrastMode;
  readonly toggleTheme: () => void;
  readonly toggleContrast: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  contrast: 'standard',
  toggleTheme: () => {},
  toggleContrast: () => {},
});

/**
 * Manages Monsoon Signal dark/light theme and high-contrast accessibility mode,
 * respecting `prefers-color-scheme` on first load.
 */
export function ThemeProvider({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [contrast, setContrast] = useState<ContrastMode>('standard');

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('setu-theme') as ThemeMode | null;
    const savedContrast = window.localStorage.getItem('setu-contrast') as ContrastMode | null;
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
    } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      setTheme('light');
    }
    if (savedContrast === 'high' || savedContrast === 'standard') {
      setContrast(savedContrast);
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-contrast', contrast);
    window.localStorage.setItem('setu-theme', theme);
    window.localStorage.setItem('setu-contrast', contrast);
  }, [theme, contrast]);

  const toggleTheme = (): void => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const toggleContrast = (): void =>
    setContrast((prev) => (prev === 'standard' ? 'high' : 'standard'));

  return (
    <ThemeContext.Provider value={{ theme, contrast, toggleTheme, toggleContrast }}>
      {children}
    </ThemeContext.Provider>
  );
}

/** Hook to access theme and high-contrast toggles. */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
