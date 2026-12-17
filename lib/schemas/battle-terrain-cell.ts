import { z } from 'zod';

import { HAZARD_DICE_PATTERN } from '@/lib/constants/battle';
import { LIGHT_LEVELS } from '@/lib/constants/battle-light';

const SPELL_ID_MAX = 200;

export const battleTerrainCellSchema = z
    .object({
        kind: z.enum([
            'wall',
            'barrier',
            'hazard',
            'difficult',
            'feature',
        ]),
        origin: z.literal('art').optional(),
        cover: z.enum(['half', 'threeQuarters']).optional(),
        label: z.string().max(60).optional(),
        difficult: z.literal(true).optional(),
        obscured: z.literal(true).optional(),
        light: z.enum(LIGHT_LEVELS).optional(),
        lightTier: z.number().int().min(0).max(9).optional(),
        blocksSight: z.literal(true).optional(),
        zoneId: z.string().max(SPELL_ID_MAX).optional(),
        untilRound: z.number().int().min(1).optional(),
        damage: z
            .object({
                dice: z
                    .string()
                    .regex(HAZARD_DICE_PATTERN)
                    .optional(),
                amount: z
                    .number()
                    .int()
                    .min(0)
                    .max(1000)
                    .optional(),
                type: z.string().min(1).max(30),
                spellId: z.string().max(SPELL_ID_MAX).optional(),
                casterId: z.string().max(SPELL_ID_MAX).optional(),
                concentrationOf: z
                    .object({
                        casterId: z.string().max(SPELL_ID_MAX),
                        castId: z.string().max(SPELL_ID_MAX),
                    })
                    .optional(),
            })
            .optional(),
    })
    .refine(
        (c) => c.kind !== 'barrier' || c.untilRound !== undefined,
        'battleSetup.validation.barrierNeedsDuration'
    );
