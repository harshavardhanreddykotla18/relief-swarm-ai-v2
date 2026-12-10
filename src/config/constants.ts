/**
 * Application-wide named constants for Setu Swarm.
 * Eliminates magic numbers across domain, agent, security, and UI layers.
 */

export const APP_NAME = 'Setu Swarm' as const;
export const APP_TAGLINE = 'Autonomous Flood-Relief Coordination Across Hyderabad & Telangana' as const;

export const DEFAULT_SEED = 20260715;
export const MAX_SIMULATION_TICKS = 1000;

/** Weather & flood risk thresholds (0-100 scale) */
export const RISK_LOW_MAX = 34;
export const RISK_MODERATE_MAX = 64;
export const RISK_HIGH_MAX = 84;
export const FLOOD_EDGE_VETO_RISK = 75;
export const RAINFALL_HIGH_MM_HR = 35;
export const RAINFALL_CRITICAL_MM_HR = 60;
export const WIND_HIGH_KMH = 45;

/** Route planning weights */
export const ROUTE_RISK_PENALTY_WEIGHT = 0.85;
export const ROUTE_MAX_SAFE_SCORE = 70;
export const AVERAGE_CONVOY_SPEED_KMH = 38;
export const RISK_SPEED_PENALTY_FACTOR = 0.45;

/** Vehicle & fleet thresholds */
export const VEHICLE_LOW_FUEL_PCT = 25;
export const VEHICLE_CRITICAL_FUEL_PCT = 15;
export const VEHICLE_FUEL_BURN_PER_KM = 0.35;

/** Inventory & supply thresholds */
export const SUPPLY_LOW_RATIO = 0.35;
export const SUPPLY_CRITICAL_RATIO = 0.15;

/** Triage weights for relief order prioritisation */
export const TRIAGE_URGENCY_WEIGHT = 45;
export const TRIAGE_POPULATION_WEIGHT = 30;
export const TRIAGE_VULNERABILITY_WEIGHT = 25;
export const TRIAGE_POPULATION_CAP = 5000;

/** Security, auth, rate limiting & API bounds */
export const SESSION_COOKIE_NAME = 'setu_session' as const;
export const CSRF_COOKIE_NAME = 'setu_csrf' as const;
export const CSRF_HEADER_NAME = 'x-csrf-token' as const;
export const IDEMPOTENCY_HEADER_NAME = 'idempotency-key' as const;
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
export const MAX_JSON_BODY_BYTES = 16_384; // 16 KB
export const LOGIN_RATE_LIMIT_MAX = 5;
export const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
export const WRITE_RATE_LIMIT_MAX = 60;
export const WRITE_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute

/** Weather caching */
export const WEATHER_REVALIDATE_SECONDS = 300; // 5 minutes
export const WEATHER_FETCH_TIMEOUT_MS = 4000;

/** Audit log bounds */
export const MAX_AUDIT_LOG_ENTRIES = 500;
export const AUDIT_GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000' as const;
