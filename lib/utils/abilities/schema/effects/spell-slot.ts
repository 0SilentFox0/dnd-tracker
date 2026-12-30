import { z } from 'zod';

import { target } from './base';

import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import {
    AmountSchema,
    FormulaSchema,
} from '@/lib/utils/abilities/schema/common';

export const RestoreSpellSlotSchema = z
    .object({
        kind: z.literal('restoreSpellSlot'),
        count: z.number().int().min(1),
        level: z.literal('cast').optional(),
        maxSlotLevel: z.number().int().min(1).max(SPELL_RANK_CAP).optional(),
        ...target,
    })
    .refine((e) => e.maxSlotLevel === undefined || e.level === 'cast', {
        message: 'maxSlotLevel needs level',
        path: ['maxSlotLevel'],
    });

export const RestoreSpellSlotLevelsSchema = z.object({
    kind: z.literal('restoreSpellSlotLevels'),
    budget: z.union([z.number().int().min(1), FormulaSchema]),
    maxSlotLevel: z.number().int().min(1).max(SPELL_RANK_CAP),
});

export const DrainSpellSlotSchema = z.object({
    kind: z.literal('drainSpellSlot'),
    count: z.number().int().min(1),
    ...target,
});

export const ChangeManaSchema = z.object({
    kind: z.literal('changeMana'),
    op: z.enum(['add', 'subtract']),
    amount: AmountSchema,
    ...target,
});
