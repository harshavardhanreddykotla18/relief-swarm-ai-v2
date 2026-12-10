import { SUPPLY_CRITICAL_RATIO, SUPPLY_LOW_RATIO } from '@/config/constants';
import type { SupplyCategory, Warehouse } from '@/domain/types';
import type { SwarmMessageBus } from './bus';

export interface SupplyShortage {
  readonly warehouseId: string;
  readonly warehouseName: string;
  readonly category: SupplyCategory;
  readonly quantity: number;
  readonly minThreshold: number;
  readonly severity: 'low' | 'critical';
}

export interface SupplyScoutOutput {
  readonly shortages: readonly SupplyShortage[];
  readonly totalUnitsByCategory: Readonly<Record<SupplyCategory, number>>;
}

/**
 * Pure inventory scan across all warehouses, flagging low and critical shortages.
 */
export function evaluateWarehouseSupplies(warehouses: readonly Warehouse[]): SupplyScoutOutput {
  const shortages: SupplyShortage[] = [];
  const totals: Record<SupplyCategory, number> = {
    water: 0,
    food_kits: 0,
    medicine: 0,
    blankets: 0,
    fuel: 0,
  };

  for (const wh of warehouses) {
    for (const item of wh.inventory) {
      totals[item.category] += item.quantity;
      const ratio = item.minThreshold > 0 ? item.quantity / item.minThreshold : 1;
      if (item.quantity <= item.minThreshold || ratio <= 1 + SUPPLY_LOW_RATIO) {
        shortages.push({
          warehouseId: wh.id,
          warehouseName: wh.name,
          category: item.category,
          quantity: item.quantity,
          minThreshold: item.minThreshold,
          severity: ratio <= 1 + SUPPLY_CRITICAL_RATIO ? 'critical' : 'low',
        });
      }
    }
  }

  return { shortages, totalUnitsByCategory: totals };
}

/**
 * Thin wrapper for SupplyScout that publishes inventory alerts on the bus.
 */
export function runSupplyScoutAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  warehouses: readonly Warehouse[];
  timestamp: string;
}): SupplyScoutOutput {
  const result = evaluateWarehouseSupplies(params.warehouses);

  params.bus.publish({
    id: `msg-ss-${params.tick}`,
    tick: params.tick,
    from: 'supplyScout',
    to: 'orderCoordinator',
    topic: 'INVENTORY_STATUS',
    payload: {
      shortageCount: result.shortages.length,
      totalUnitsByCategory: result.totalUnitsByCategory,
    },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'supplyScout',
    inputs: { warehouseCount: params.warehouses.length },
    decision: `Identified ${result.shortages.length} warehouse stock warnings`,
    rationale:
      result.shortages.length > 0
        ? `Lowest stock: ${result.shortages[0]?.category} at ${result.shortages[0]?.warehouseName} (${result.shortages[0]?.quantity} left).`
        : 'All warehouse inventories are above minimum safety thresholds.',
    timestamp: params.timestamp,
  });

  return result;
}
