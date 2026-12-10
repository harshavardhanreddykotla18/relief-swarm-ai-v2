import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import React from 'react';
import { SiteShell } from '@/components/SiteShell';
import { ThemeProvider } from '@/components/ThemeProvider';
import { APP_NAME, APP_TAGLINE } from '@/config/constants';
import './globals.css';

const sansFont = localFont({
  src: './fonts/plus-jakarta-sans.woff2',
  variable: '--font-sans',
  display: 'swap',
});

const monoFont = localFont({
  src: './fonts/jetbrains-mono.woff2',
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — Monsoon Flood Relief Command`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_TAGLINE,
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      data-theme="dark"
      data-contrast="standard"
      data-nonce={nonce}
      className={`${sansFont.variable} ${monoFont.variable}`}
    >
      <body className="font-sans antialiased">
        <ThemeProvider>
          <SiteShell>{children}</SiteShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
