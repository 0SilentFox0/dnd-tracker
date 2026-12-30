import { z } from 'zod';

import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';

export const simulationRequestSchema = z.strictObject({
    rules: RulesetPatchSchema,
    heroIds: z.array(z.string()).max(SIM_LIMITS.heroes).optional(),
    enemies: z.discriminatedUnion('from', [
        z.strictObject({ from: z.literal('auto') }),
        z.strictObject({ from: z.literal('battle'), battleId: z.string() }),
        z.strictObject({
            from: z.literal('list'),
            units: z
                .array(
                    z.strictObject({
                        unitId: z.string(),
                        quantity: z.number().int().min(1).max(SIM_LIMITS.enemies),
                    })
                )
                .min(1)
                .max(SIM_LIMITS.enemies),
        }),
    ]),
});

export type SimulationRequest = z.infer<typeof simulationRequestSchema>;
