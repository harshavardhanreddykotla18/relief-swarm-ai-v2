/**
 * Core domain types for Setu Swarm: Hyderabad & Telangana monsoon flood relief.
 * Reuses problem-statement vocabulary: weather, vehicle, supply, safeRoute,
 * reliefOrder, delivery, agent, swarm.
 */

export type SupplyCategory = 'water' | 'food_kits' | 'medicine' | 'blankets' | 'fuel';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export type UserRole = 'coordinator' | 'driver' | 'viewer';

export interface Coordinates {
  readonly lat: number;
  readonly lng: number;
}

export interface DistrictWeather {
  readonly districtId: string;
  readonly districtName: string;
  readonly coordinates: Coordinates;
  readonly rainfallMmPerHr: number;
  readonly windSpeedKmh: number;
  readonly waterLevelCm: number;
  readonly visibilityKm: number;
  readonly riskScore: number;
  readonly riskLevel: RiskLevel;
  readonly alertMessage: string;
  readonly source: 'open-meteo' | 'offline-fixture';
  readonly updatedAt: string;
}

export type VehicleType = 'amphibious_truck' | '4x4_van' | 'medical_ambulance' | 'fuel_tanker';
export type VehicleStatus = 'available' | 'en_route' | 'loading' | 'maintenance' | 'stranded';

export interface Vehicle {
  readonly id: string;
  readonly callsign: string;
  readonly type: VehicleType;
  readonly status: VehicleStatus;
  readonly currentNodeId: string;
  readonly coordinates: Coordinates;
  readonly capacityKg: number;
  readonly fuelPct: number;
  readonly assignedOrderId: string | null;
  readonly driverName: string;
}

export interface SupplyStock {
  readonly category: SupplyCategory;
  readonly quantity: number;
  readonly unit: string;
  readonly minThreshold: number;
  readonly unitWeightKg: number;
}

export interface Warehouse {
  readonly id: string;
  readonly name: string;
  readonly districtId: string;
  readonly nodeId: string;
  readonly coordinates: Coordinates;
  readonly inventory: readonly SupplyStock[];
}

export interface ReliefCamp {
  readonly id: string;
  readonly name: string;
  readonly districtId: string;
  readonly nodeId: string;
  readonly coordinates: Coordinates;
  readonly population: number;
  readonly vulnerabilityIndex: number; // 0 to 1
  readonly urgencyLevel: RiskLevel;
  readonly neededSupplies: Readonly<Partial<Record<SupplyCategory, number>>>;
}

export interface RoadNode {
  readonly id: string;
  readonly name: string;
  readonly districtId: string;
  readonly coordinates: Coordinates;
  readonly kind: 'warehouse' | 'camp' | 'junction';
}

export interface RoadEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly distanceKm: number;
  readonly baseFloodRisk: number; // 0-100
  readonly roadName: string;
  readonly elevationMeters: number;
  readonly isPassable: boolean;
}

export interface SafeRoute {
  readonly originNodeId: string;
  readonly destinationNodeId: string;
  readonly pathNodeIds: readonly string[];
  readonly edgeIds: readonly string[];
  readonly totalDistanceKm: number;
  readonly estimatedMinutes: number;
  readonly maxEdgeRisk: number;
  readonly averageRisk: number;
  readonly isSafe: boolean;
  readonly reasons: readonly string[];
}

export type OrderStatus =
  | 'pending'
  | 'prioritised'
  | 'dispatched'
  | 'in_transit'
  | 'rerouted'
  | 'delivered'
  | 'vetoed';

export interface ReliefOrder {
  readonly id: string;
  readonly campId: string;
  readonly campName: string;
  readonly warehouseId: string | null;
  readonly items: Readonly<Partial<Record<SupplyCategory, number>>>;
  readonly urgency: RiskLevel;
  readonly priorityScore: number;
  readonly status: OrderStatus;
  readonly assignedVehicleId: string | null;
  readonly route: SafeRoute | null;
  readonly vetoReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly createdBy: string;
}

export type AgentName =
  | 'weatherSentinel'
  | 'fleetTracker'
  | 'supplyScout'
  | 'routePlanner'
  | 'orderCoordinator'
  | 'dispatch'
  | 'safetyAuditor'
  | 'orchestrator';

export interface AgentDecisionRecord {
  readonly id: string;
  readonly tick: number;
  readonly agent: AgentName;
  readonly inputs: Record<string, unknown>;
  readonly decision: string;
  readonly rationale: string;
  readonly timestamp: string;
  readonly prevHash: string;
  readonly hash: string;
}

export interface AgentHealth {
  readonly agent: AgentName;
  readonly role: string;
  readonly status: 'healthy' | 'degraded';
  readonly lastRunAt: string | null;
  readonly lastDecision: string;
  readonly messagesProcessed: number;
}

export interface SwarmState {
  readonly tick: number;
  readonly seed: number;
  readonly lastUpdated: string;
  readonly weather: readonly DistrictWeather[];
  readonly vehicles: readonly Vehicle[];
  readonly warehouses: readonly Warehouse[];
  readonly camps: readonly ReliefCamp[];
  readonly roadNodes: readonly RoadNode[];
  readonly roadEdges: readonly RoadEdge[];
  readonly orders: readonly ReliefOrder[];
  readonly auditLog: readonly AgentDecisionRecord[];
  readonly agentHealth: readonly AgentHealth[];
}
