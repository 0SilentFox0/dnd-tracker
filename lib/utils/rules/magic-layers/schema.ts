import { z } from 'zod';

import { MAX_MANA } from './defaults';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { FormulaSchema } from '@/lib/utils/abilities/schema/common';
import { NonRandomEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { SCALE_ID_RE } from '@/lib/utils/abilities/schema/kinds';

export const MAGIC_PAYMENTS = [
    'system',
    'mana',
    'copies',
    'charges',
    'health',
    'scale',
    'none',
] as const;

export { MAX_MANA };

/** One entry per spell level from 1, up to 9 or the tenth */
const byLevel = (min: number, max: number) =>
    z.array(z.number().int().min(min).max(max)).min(9).max(SPELL_RANK_CAP);

const weightRate = (max: number) => z.number().min(0.25).max(max);

const RollSchema = z.object({
    bonus: z.union([
        z.number().int().min(-20).max(30),
        FormulaSchema,
        z.literal('spellAttack'),
    ]),
    /** Set on the rules a player gets when the bonus reads a scale of the DM */
    bonusHidden: z.boolean().optional(),
    atLeast: z.number().int().min(1).max(60),
    perLevel: z.number().int().min(0).max(10),
    fromLevel: z.number().int().min(1).max(SPELL_RANK_CAP),
    rolls: z.enum(['player', 'auto']),
    onFail: z
        .object({
            cost: z.enum(['full', 'half', 'none']).default('full'),
            effects: z.array(NonRandomEffectSchema).max(4).default([]),
        })
        .default({ cost: 'full', effects: [] }),
});

export const MagicLayersShape = z.strictObject({
    payment: z.enum(MAGIC_PAYMENTS),
    shortfall: z.enum(['refuse', 'health']),
    /** Mana or scale price by spell level */
    prices: byLevel(0, 999),
    healthPrices: byLevel(1, 99),
    mana: z.object({
        /** Empty: the built-in word for mana */
        name: z.string().trim().max(40),
        color: z
            .string()
            .refine(
                (c) => WORLD_SESSION_COLORS.includes(c),
                'rules.validation.scaleColor'
            ),
        view: z.enum(['bar', 'pips']),
        max: z.union([z.literal('slots'), FormulaSchema]),
    }),
    charges: z.object({
        uses: byLevel(0, 20),
        per: z.enum(['battle', 'short', 'long']),
    }),
    scale: z
        .object({
            id: z.string().regex(SCALE_ID_RE),
            change: z.enum(['spend', 'gain']),
        })
        .nullable(),
    recovery: z.object({
        /** Mana; copies take only `none` and `all` */
        short: z.union([
            z.enum(['none', 'half', 'all']),
            z.number().int().min(0).max(MAX_MANA),
        ]),
        perRound: z.number().int().min(0).max(999),
        start: z.enum(['full', 'empty']),
    }),
    roll: RollSchema.nullable(),
    /** Only for a base whose spells have a weight of their own */
    weight: z.object({
        perUnit: weightRate(100),
        healthPerUnit: weightRate(10),
        testFail: z.enum(['full', 'half', 'none']),
    }),
});

export type MagicLayersRules = z.output<typeof MagicLayersShape>;

export type MagicPayment = MagicLayersRules['payment'];
