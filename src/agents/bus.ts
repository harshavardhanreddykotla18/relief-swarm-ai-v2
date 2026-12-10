import { createHash } from 'node:crypto';
import { AUDIT_GENESIS_HASH, MAX_AUDIT_LOG_ENTRIES } from '@/config/constants';
import { AgentBusMessageSchema, type AgentBusMessage } from '@/domain/schemas';
import { err, ok, type Result } from '@/domain/result';
import type { AgentDecisionRecord, AgentName } from '@/domain/types';

export type BusSubscriber = (message: AgentBusMessage) => void;

/**
 * Computes a deterministic SHA-256 hash for a tamper-evident audit log entry.
 */
export function computeAuditHash(
  prevHash: string,
  entry: Omit<AgentDecisionRecord, 'prevHash' | 'hash'>,
): string {
  const canonical = JSON.stringify({
    prevHash,
    id: entry.id,
    tick: entry.tick,
    agent: entry.agent,
    inputs: entry.inputs,
    decision: entry.decision,
    rationale: entry.rationale,
    timestamp: entry.timestamp,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Verifies the integrity of a hash-chained audit log.
 * Returns true if every entry's prevHash and hash match the cryptographic chain.
 */
export function verifyAuditChain(entries: readonly AgentDecisionRecord[]): boolean {
  let expectedPrev = AUDIT_GENESIS_HASH as string;
  for (const entry of entries) {
    if (entry.prevHash !== expectedPrev) {
      return false;
    }
    const recomputed = computeAuditHash(entry.prevHash, {
      id: entry.id,
      tick: entry.tick,
      agent: entry.agent,
      inputs: entry.inputs,
      decision: entry.decision,
      rationale: entry.rationale,
      timestamp: entry.timestamp,
    });
    if (entry.hash !== recomputed) {
      return false;
    }
    expectedPrev = entry.hash;
  }
  return true;
}

/**
 * Typed in-memory message bus for inter-agent communication.
 * All messages are Zod-validated before delivery, and decisions are
 * recorded in a tamper-evident SHA-256 hash-chained audit log.
 */
export class SwarmMessageBus {
  private subscribers: Map<AgentName | 'broadcast', BusSubscriber[]> = new Map();
  private messages: AgentBusMessage[] = [];
  private auditLog: AgentDecisionRecord[] = [];
  private sequence = 0;

  constructor(initialAuditLog: readonly AgentDecisionRecord[] = []) {
    this.auditLog = [...initialAuditLog];
  }

  /** Subscribes a listener to a specific recipient or 'broadcast'. */
  subscribe(target: AgentName | 'broadcast', handler: BusSubscriber): () => void {
    const existing = this.subscribers.get(target) ?? [];
    existing.push(handler);
    this.subscribers.set(target, existing);
    return () => {
      const list = this.subscribers.get(target) ?? [];
      this.subscribers.set(
        target,
        list.filter((fn) => fn !== handler),
      );
    };
  }

  /** Validates and publishes a message on the bus. */
  publish(rawMessage: AgentBusMessage): Result<AgentBusMessage, string> {
    const parsed = AgentBusMessageSchema.safeParse(rawMessage);
    if (!parsed.success) {
      return err(`Invalid bus message: ${parsed.error.issues[0]?.message ?? 'unknown error'}`);
    }
    const msg = parsed.data;
    this.messages.push(msg);

    const targets = msg.to === 'broadcast' ? Array.from(this.subscribers.values()).flat() : [
      ...(this.subscribers.get(msg.to) ?? []),
      ...(this.subscribers.get('broadcast') ?? []),
    ];
    for (const handler of targets) {
      handler(msg);
    }
    return ok(msg);
  }

  /** Appends a tamper-evident decision record to the hash-chained audit log. */
  recordDecision(params: {
    tick: number;
    agent: AgentName;
    inputs: Record<string, unknown>;
    decision: string;
    rationale: string;
    timestamp: string;
  }): AgentDecisionRecord {
    this.sequence += 1;
    const prevHash = this.auditLog.at(-1)?.hash ?? AUDIT_GENESIS_HASH;
    const baseEntry = {
      id: `aud-${params.tick}-${this.sequence}`,
      tick: params.tick,
      agent: params.agent,
      inputs: params.inputs,
      decision: params.decision,
      rationale: params.rationale,
      timestamp: params.timestamp,
    };
    const hash = computeAuditHash(prevHash, baseEntry);
    const fullRecord: AgentDecisionRecord = { ...baseEntry, prevHash, hash };
    this.auditLog.push(fullRecord);
    if (this.auditLog.length > MAX_AUDIT_LOG_ENTRIES) {
      this.auditLog = this.auditLog.slice(-MAX_AUDIT_LOG_ENTRIES);
    }
    return fullRecord;
  }

  /** Returns all messages published during the current session. */
  getMessages(): readonly AgentBusMessage[] {
    return this.messages;
  }

  /** Returns the immutable hash-chained audit log. */
  getAuditLog(): readonly AgentDecisionRecord[] {
    return this.auditLog;
  }
}
