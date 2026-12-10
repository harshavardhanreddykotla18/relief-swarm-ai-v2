import { NextResponse } from 'next/server';
import { verifyAuditChain } from '@/agents/bus';
import { exportAuditLogToCsv } from '@/services/auditService';
import { getSwarmState } from '@/services/swarmStore';

/**
 * Returns the tamper-evident hash-chained audit log, optionally filtered by agent
 * or exported as a formula-safe CSV download.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const agentFilter = url.searchParams.get('agent');
  const format = url.searchParams.get('format');

  const state = await getSwarmState();
  const chainValid = verifyAuditChain(state.auditLog);
  const entries = agentFilter
    ? state.auditLog.filter((e) => e.agent === agentFilter)
    : state.auditLog;

  if (format === 'csv') {
    const csv = exportAuditLogToCsv(entries);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="setu-swarm-audit.csv"',
      },
    });
  }

  return NextResponse.json({
    chainValid,
    count: entries.length,
    entries,
  });
}
