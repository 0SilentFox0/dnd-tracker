import { z } from 'zod';

import { flagBase, linkableFlagBase } from './base';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';

export const SPELL_FLAG_SCHEMAS = [
    z.object({
        ...linkableFlagBase,
        flag: z.literal('spellImmunity'),
        spellIds: z
            .array(z.string().min(1))
            .max(LIST_LIMITS.refs)
            .min(1)
            .optional(),
        maxLevel: z.number().int().min(0).max(SPELL_RANK_CAP).optional(),
        upcastLevel: z.literal(true).optional(),
    }),
    z
        .object({
            ...linkableFlagBase,
            flag: z.literal('spellFailure'),
            percent: z.number().int().min(1).max(100),
            somaticOnly: z.literal(true).optional(),
            verbalOnly: z.literal(true).optional(),
        })
        .refine((f) => !(f.somaticOnly && f.verbalOnly), {
            message: 'abilities.validation.spellFailureExclusive',
            path: ['verbalOnly'],
        }),
    z.object({
        ...flagBase,
        flag: z.literal('revealed'),
        to: z.literal('grantSource').optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('creatureTypeAs'),
        type: z.string().trim().min(1).max(40),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('noSpellcasting'),
        // own spells up to this level stay castable; granted ones stay banned
        allowOwnUpToLevel: z
            .number()
            .int()
            .min(0)
            .max(SPELL_RANK_CAP)
            .optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('noRestBenefit') }),
    z.object({ ...flagBase, flag: z.literal('noFallDamage') }),
] as const;
