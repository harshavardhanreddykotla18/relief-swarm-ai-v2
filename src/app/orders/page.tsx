import type { Metadata } from 'next';
import React from 'react';
import { OrdersClient } from '@/components/OrdersClient';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Relief Orders',
  description: 'Create, triage, and track flood-relief supply orders across Telangana camps.',
};

export default async function OrdersPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  return <OrdersClient initialOrders={state.orders} camps={state.camps} />;
}
