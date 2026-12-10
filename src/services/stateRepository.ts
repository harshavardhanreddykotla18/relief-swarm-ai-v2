import { Redis } from '@upstash/redis';
import { runSwarmTick } from '@/agents/orchestrator';
import { DEFAULT_SEED } from '@/config/constants';
import { createInitialSwarmState, SEED_TIMESTAMP } from '@/domain/seedData';
import type { ReliefOrder, SwarmState } from '@/domain/types';

const REDIS_STATE_KEY = 'setu_swarm:state:v1';
const REDIS_IDEM_PREFIX = 'setu_swarm:idem:';
const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24;
const TICK_BUCKET_MS = 5 * 60 * 1000;

/**
 * Persistence contract for SwarmState and order idempotency keys.
 * Enables stateless serverless execution (Upstash Redis) with an in-memory fallback
 * for tests and zero-key local runs.
 */
export interface SwarmStateRepository {
  loadState(): Promise<SwarmState | null>;
  saveState(state: SwarmState): Promise<void>;
  getIdempotentOrder(key: string): Promise<ReliefOrder | null>;
  setIdempotentOrder(key: string, order: ReliefOrder): Promise<void>;
  reset(): Promise<void>;
}

const globalRepo = globalThis as unknown as {
  __setuMemoryRepoState?: SwarmState | null;
  __setuMemoryIdem?: Map<string, ReliefOrder>;
};

/**
 * In-memory repository used exclusively in tests and when Upstash env vars are absent.
 */
export class InMemorySwarmRepository implements SwarmStateRepository {
  async loadState(): Promise<SwarmState | null> {
    return globalRepo.__setuMemoryRepoState ?? null;
  }

  async saveState(state: SwarmState): Promise<void> {
    globalRepo.__setuMemoryRepoState = state;
  }

  async getIdempotentOrder(key: string): Promise<ReliefOrder | null> {
    return globalRepo.__setuMemoryIdem?.get(key) ?? null;
  }

  async setIdempotentOrder(key: string, order: ReliefOrder): Promise<void> {
    if (!globalRepo.__setuMemoryIdem) {
      globalRepo.__setuMemoryIdem = new Map();
    }
    globalRepo.__setuMemoryIdem.set(key, order);
  }

  async reset(): Promise<void> {
    globalRepo.__setuMemoryRepoState = null;
    globalRepo.__setuMemoryIdem?.clear();
  }
}

/**
 * Serverless-safe Upstash Redis repository for multi-instance state persistence.
 */
export class UpstashSwarmRepository implements SwarmStateRepository {
  private readonly redis: Redis;

  constructor(url: string, token: string) {
    this.redis = new Redis({ url, token });
  }

  async loadState(): Promise<SwarmState | null> {
    return await this.redis.get<SwarmState>(REDIS_STATE_KEY);
  }

  async saveState(state: SwarmState): Promise<void> {
    await this.redis.set(REDIS_STATE_KEY, state);
  }

  async getIdempotentOrder(key: string): Promise<ReliefOrder | null> {
    return await this.redis.get<ReliefOrder>(`${REDIS_IDEM_PREFIX}${key}`);
  }

  async setIdempotentOrder(key: string, order: ReliefOrder): Promise<void> {
    await this.redis.set(`${REDIS_IDEM_PREFIX}${key}`, order, { ex: IDEMPOTENCY_TTL_SECONDS });
  }

  async reset(): Promise<void> {
    await this.redis.del(REDIS_STATE_KEY);
  }
}

/**
 * Derives a deterministic baseline SwarmState from `(seed + time-bucket tick)` so any
 * stateless serverless instance computes the exact same initial world state.
 */
export function deriveDeterministicBaselineState(
  nowMs = Date.now(),
  seed = DEFAULT_SEED,
): SwarmState {
  if (process.env.NODE_ENV === 'test') {
    return createInitialSwarmState(seed);
  }
  const baseMs = Date.parse(SEED_TIMESTAMP);
  const elapsedBuckets = Math.max(0, Math.floor((nowMs - baseMs) / TICK_BUCKET_MS));
  const boundedTicks = elapsedBuckets % 4;
  let state = createInitialSwarmState(seed);
  for (let i = 0; i < boundedTicks; i += 1) {
    state = runSwarmTick(state);
  }
  return state;
}

/**
 * Returns the configured SwarmStateRepository (Upstash Redis when env vars exist,
 * otherwise InMemorySwarmRepository).
 */
export function getStateRepository(): SwarmStateRepository {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token && process.env.NODE_ENV !== 'test') {
    return new UpstashSwarmRepository(url, token);
  }
  return new InMemorySwarmRepository();
}
