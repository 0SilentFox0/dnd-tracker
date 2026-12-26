import { z } from 'zod';

import { MONSTER_SIZES } from '@/lib/constants/content/monster';
import { TARGETING_BOUNDS } from '@/lib/constants/spells/spells';
import { CastObjectSchema } from '@/lib/utils/abilities/schema/cast-value';
import { FormulaSchema } from '@/lib/utils/abilities/schema/common';
import { sizeRangeValid } from '@/lib/utils/abilities/schema/conditions';

export const bounded = (key: keyof typeof TARGETING_BOUNDS) =>
    z
        .number()
        .int()
        .min(TARGETING_BOUNDS[key][0])
        .max(TARGETING_BOUNDS[key][1]);

export const orFormula = <N extends z.ZodType>(n: N) =>
    z.union([n, FormulaSchema]);

export const orFormulaOrCast = <N extends z.ZodType>(n: N) =>
    z.union([n, FormulaSchema, CastObjectSchema]);

export const SpellTargetFilterSchema = z.object({
    creatureTypes: z
        .array(z.string().trim().min(1).max(40))
        .min(1)
        .max(10)
        .optional(),
    /** Rule-system target tags, any of which must hold (e.g. a creature trait) */
    tags: z.array(z.string().trim().min(1).max(40)).min(1).max(5).optional(),
    maxCr: z.number().min(0).max(30).optional(),
    maxCrPerLevel: z.number().min(0).max(5).optional(),
    movement: z.literal('fly').optional(),
    sizes: z
        .object({
            min: z.enum(MONSTER_SIZES).optional(),
            /** `belowCaster` = smaller than the caster */
            max: z.enum([...MONSTER_SIZES, 'belowCaster']).optional(),
        })
        .refine(sizeRangeValid, { message: 'abilities.validation.sizeRange' })
        .optional(),
    /** Conditions the target must carry, any of them; GRAPPLED_BY_CASTER is a special key */
    conditions: z
        .array(z.string().trim().min(1).max(40))
        .min(1)
        .max(6)
        .optional(),
    excludeCreatureTypes: z
        .array(z.string().trim().min(1).max(40))
        .min(1)
        .max(10)
        .optional(),
    requiresLineOfSight: z.literal(true).optional(),
    /** Only who wears no armour */
    unarmored: z.literal(true).optional(),
    /** Also pickable while knocked out (unconscious, not dead) */
    downed: z.literal(true).optional(),
});

