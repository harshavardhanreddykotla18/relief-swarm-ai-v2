import { z } from 'zod';

/**
 * Strict Zod validation schemas for all API inputs, outputs, and agent bus messages.
 * Unknown fields are rejected via `.strict()` to prevent mass-assignment or pollution.
 */

export const SupplyCategorySchema = z.enum([
  'water',
  'food_kits',
  'medicine',
  'blankets',
  'fuel',
]);

export const RiskLevelSchema = z.enum(['low', 'moderate', 'high', 'critical']);

export const UserRoleSchema = z.enum(['coordinator', 'driver', 'viewer']);

export const AgentNameSchema = z.enum([
  'weatherSentinel',
  'fleetTracker',
  'supplyScout',
  'routePlanner',
  'orderCoordinator',
  'dispatch',
  'safetyAuditor',
  'orchestrator',
]);

export const LoginInputSchema = z
  .object({
    email: z.string().trim().email().max(120),
    password: z.string().min(8).max(128),
  })
  .strict();

export const CreateOrderInputSchema = z
  .object({
    campId: z.string().trim().min(2).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    urgency: RiskLevelSchema.optional(),
    items: z
      .object({
        water: z.number().int().min(0).max(10000).optional(),
        food_kits: z.number().int().min(0).max(10000).optional(),
        medicine: z.number().int().min(0).max(5000).optional(),
        blankets: z.number().int().min(0).max(10000).optional(),
        fuel: z.number().int().min(0).max(5000).optional(),
      })
      .strict()
      .refine((obj) => Object.values(obj).some((v) => typeof v === 'number' && v > 0), {
        message: 'At least one supply item quantity must be greater than zero.',
      }),
  })
  .strict();

export const RoutePlanInputSchema = z
  .object({
    originNodeId: z.string().trim().min(2).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    destinationNodeId: z.string().trim().min(2).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    avoidFlooded: z.boolean().default(true),
  })
  .strict();

export const SwarmTickInputSchema = z
  .object({
    simulateWeatherSpike: z.boolean().optional(),
    districtId: z.string().trim().max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
    seed: z.number().int().min(1).max(2147483647).optional(),
  })
  .strict();

export const BriefingInputSchema = z
  .object({
    focusDistrict: z.string().trim().max(64).regex(/^[a-zA-Z0-9 _-]+$/).optional(),
  })
  .strict();

export const BriefingOutputSchema = z
  .object({
    summary: z.string().min(10).max(800),
    topActions: z.array(z.string().min(5).max(240)).min(1).max(5),
    source: z.enum(['gemini', 'deterministic-fallback']),
  })
  .strict();

export const AgentBusMessageSchema = z
  .object({
    id: z.string().min(1),
    tick: z.number().int().min(0),
    from: AgentNameSchema,
    to: z.union([AgentNameSchema, z.literal('broadcast')]),
    topic: z.enum([
      'WEATHER_ALERT',
      'FLEET_TELEMETRY',
      'INVENTORY_STATUS',
      'ORDER_PRIORITISED',
      'ROUTE_COMPUTED',
      'DISPATCH_PROPOSED',
      'SAFETY_AUDIT_RESULT',
      'TICK_COMPLETE',
    ]),
    payload: z.record(z.string(), z.unknown()),
    timestamp: z.string().datetime(),
  })
  .strict();

export type LoginInput = z.infer<typeof LoginInputSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;
export type RoutePlanInput = z.infer<typeof RoutePlanInputSchema>;
export type SwarmTickInput = z.infer<typeof SwarmTickInputSchema>;
export type BriefingOutput = z.infer<typeof BriefingOutputSchema>;
export type AgentBusMessage = z.infer<typeof AgentBusMessageSchema>;
