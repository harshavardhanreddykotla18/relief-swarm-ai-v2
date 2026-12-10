import type { Metadata } from 'next';
import React from 'react';
import { verifyAuditChain } from '@/agents/bus';
import { AuditClient } from '@/components/AuditClient';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Audit Log',
  description: 'Tamper-evident hash-chained agent decision log with filters and CSV export.',
};

export default async function AuditPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  const chainValid = verifyAuditChain(state.auditLog);
  return <AuditClient entries={state.auditLog} chainValid={chainValid} />;
}
