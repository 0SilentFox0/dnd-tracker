import { z } from 'zod';

import { LIGHT_LEVELS } from '@/lib/constants/battle-light';
import {
    ZoneBarrierSchema,
    ZoneMissileSchema,
    ZoneSpellBlockSchema,
    ZoneTeleportSchema,
    zoneTriggerConflicts,
    ZoneTriggerSchema,
} from '@/lib/utils/spells/model/zone-schema';

export const ZONE_TERRAIN = ['difficult', 'obscured', 'blocksSight'] as const;

const ZoneMoveSchema = z.object({
    feet: z.number().int().min(5).max(120),
    by: z.enum(['action', 'bonusAction', 'drift', 'free']),
});

export const zoneSchema = <N extends z.ZodType>(rounds: N) =>
    z
        .object({
            rounds: rounds.optional(),
            label: z.string().max(60).optional(),
            terrain: z.array(z.enum(ZONE_TERRAIN)).min(1).max(3).optional(),
            light: z.enum(LIGHT_LEVELS).optional(),
            side: z.enum(['enemies', 'all']).optional(),
            onEnter: ZoneTriggerSchema.optional(),
            onTurnStart: ZoneTriggerSchema.optional(),
            onExit: ZoneTriggerSchema.optional(),
            onTurnEnd: ZoneTriggerSchema.optional(),
            onRound: z
                .array(
                    ZoneTriggerSchema.extend({
                        round: z.number().int().min(1).max(20),
                    })
                )
                .min(1)
                .max(10)
                .optional(),
            onMove: ZoneTriggerSchema.extend({
                perFeet: z.number().int().min(5).max(30),
            }).optional(),
            move: ZoneMoveSchema.optional(),
            barrier: ZoneBarrierSchema.optional(),
            blocksMissiles: ZoneMissileSchema.optional(),
            blocksTeleport: ZoneTeleportSchema.optional(),
            blocksSpells: ZoneSpellBlockSchema.optional(),
            hidden: z.literal(true).optional(),
            consumeOnFire: z.literal(true).optional(),
            suppress: z.literal('magic').optional(),
        })
        .refine((z) => !(z.barrier && z.move), {
            message: 'spells.zone.barrierMove',
            path: ['barrier'],
        })
        .refine((z) => !zoneTriggerConflicts(z), {
            message: 'spells.zone.saveAndTest',
            path: ['onEnter'],
        });
