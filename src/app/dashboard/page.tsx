import type { Metadata } from 'next';
import React from 'react';
import { DashboardClient } from '@/components/DashboardClient';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Command Center',
  description: 'Live command center for Telangana flood-relief KPIs, map, deliveries, and agent feed.',
};

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  return <DashboardClient initialState={state} />;
}
