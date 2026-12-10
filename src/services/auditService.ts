import type { AgentDecisionRecord } from '@/domain/types';

const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and escapes CSV cells per RFC 4180.
 */
export function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const neutralized = FORMULA_PREFIXES.some((prefix) => str.startsWith(prefix))
    ? `'${str}`
    : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Serializes audit log records to a safe CSV string including hash-chain columns.
 */
export function exportAuditLogToCsv(entries: readonly AgentDecisionRecord[]): string {
  const header = [
    'id',
    'tick',
    'agent',
    'decision',
    'rationale',
    'timestamp',
    'prevHash',
    'hash',
  ].join(',');

  const rows = entries.map((e) =>
    [
      escapeCsvCell(e.id),
      escapeCsvCell(e.tick),
      escapeCsvCell(e.agent),
      escapeCsvCell(e.decision),
      escapeCsvCell(e.rationale),
      escapeCsvCell(e.timestamp),
      escapeCsvCell(e.prevHash),
      escapeCsvCell(e.hash),
    ].join(','),
  );

  return [header, ...rows].join('\n');
}
