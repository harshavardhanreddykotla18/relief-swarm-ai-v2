import type { Metadata } from 'next';
import React from 'react';
import { RoutesClient } from '@/components/RoutesClient';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Safe Route Planner',
  description: 'Compare flood-safe elevated corridors against risky inundated routes in Telangana.',
};

export default async function RoutesPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  return <RoutesClient nodes={state.roadNodes} />;
}
