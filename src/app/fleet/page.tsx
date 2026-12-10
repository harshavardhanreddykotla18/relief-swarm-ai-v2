import type { Metadata } from 'next';
import React from 'react';
import { FleetClient } from '@/components/FleetClient';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Fleet Locations',
  description: 'Live GPS positions, fuel reserves, and status filters for Telangana relief vehicles.',
};

export default async function FleetPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  return <FleetClient initialVehicles={state.vehicles} />;
}
