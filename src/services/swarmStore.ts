import { calculateTriageScore } from '@/agents/orderCoordinatorAgent';
import { runSwarmTick, type OrchestratorTickOptions } from '@/agents/orchestrator';
import { DEFAULT_SEED } from '@/config/constants';
import { err, ok, type Result } from '@/domain/result';
import type { CreateOrderInput } from '@/domain/schemas';
import { createInitialSwarmState } from '@/domain/seedData';
import type { ReliefOrder, SwarmState } from '@/domain/types';
import {
  deriveDeterministicBaselineState,
  getStateRepository,
} from './stateRepository';

/**
 * Loads the persisted SwarmState from the repository, or derives a deterministic
 * baseline state from `(seed + time bucket)` on cold serverless starts.
 */
export async function getSwarmState(): Promise<SwarmState> {
  const repo = getStateRepository();
  const existing = await repo.loadState();
  if (existing) return existing;

  const baseline = deriveDeterministicBaselineState();
  await repo.saveState(baseline);
  return baseline;
}

/** Resets the SwarmState to a fresh deterministic seed (useful in tests). */
export async function resetSwarmState(seed = DEFAULT_SEED): Promise<SwarmState> {
  const repo = getStateRepository();
  await repo.reset();
  const initial = createInitialSwarmState(seed);
  await repo.saveState(initial);
  return initial;
}

/** Advances the swarm by one deterministic orchestrator tick and persists it. */
export async function advanceSwarmTick(
  options: OrchestratorTickOptions = {},
): Promise<SwarmState> {
  const repo = getStateRepository();
  const current = await getSwarmState();
  const next = runSwarmTick(current, options);
  await repo.saveState(next);
  return next;
}

/** Updates weather telemetry inside the persisted SwarmState. */
export async function updateSwarmWeather(
  weather: SwarmState['weather'],
): Promise<SwarmState> {
  const repo = getStateRepository();
  const current = await getSwarmState();
  const next: SwarmState = { ...current, weather };
  await repo.saveState(next);
  return next;
}

/**
 * Creates a new ReliefOrder with idempotency-key deduplication and triage scoring,
 * persisted via the configured SwarmStateRepository.
 */
export async function createReliefOrder(params: {
  input: CreateOrderInput;
  createdBy: string;
  idempotencyKey?: string | null;
}): Promise<Result<{ order: ReliefOrder; deduplicated: boolean }, string>> {
  const repo = getStateRepository();
  const key = params.idempotencyKey?.trim();

  if (key) {
    const existing = await repo.getIdempotentOrder(key);
    if (existing) {
      return ok({ order: existing, deduplicated: true });
    }
  }

  const current = await getSwarmState();
  const camp = current.camps.find((c) => c.id === params.input.campId);
  if (!camp) {
    return err(`Unknown relief camp: ${params.input.campId}`);
  }

  const urgency = params.input.urgency ?? camp.urgencyLevel;
  const priorityScore = calculateTriageScore(urgency, camp.population, camp.vulnerabilityIndex);
  const now = new Date().toISOString();
  const orderId = `ord-${current.orders.length + 2001}`;

  const order: ReliefOrder = {
    id: orderId,
    campId: camp.id,
    campName: camp.name,
    warehouseId: null,
    items: { ...params.input.items },
    urgency,
    priorityScore,
    status: 'pending',
    assignedVehicleId: null,
    route: null,
    vetoReason: null,
    createdAt: now,
    updatedAt: now,
    createdBy: params.createdBy,
  };

  await repo.saveState({
    ...current,
    orders: [order, ...current.orders],
  });

  if (key) {
    await repo.setIdempotentOrder(key, order);
  }

  return ok({ order, deduplicated: false });
}
