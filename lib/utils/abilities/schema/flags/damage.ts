import { z } from 'zod';

import { flagBase } from './base';

import { DICE_RE } from '@/lib/utils/abilities/schema/kinds';

// Editor text/select inputs emit strings; numeric ones become numbers
const asNumberText = (v: unknown) =>
    typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;

const damageTypes = z
    .array(z.string().trim().min(1).max(40))
    .min(1)
    .max(13)
    .optional();

export const DAMAGE_FLAG_SCHEMAS = [
    z.object({
        ...flagBase,
        flag: z.literal('damageReduction'),
        amount: z.preprocess(
            asNumberText,
            z.union([z.number().int().min(1).max(100), z.string().regex(DICE_RE)])
        ),
        damageTypes,
        perTurn: z.preprocess((v) => (v === '1' ? 1 : v), z.literal(1)).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('damageThreshold'),
        value: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('ignoreResistance'),
        damageTypes,
    }),
] as const;
