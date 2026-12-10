import type { Metadata } from 'next';
import React from 'react';
import { LoginForm } from '@/components/LoginForm';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to Setu Swarm with coordinator, driver, or viewer credentials.',
};

export default function LoginPage(): React.JSX.Element {
  return <LoginForm />;
}
