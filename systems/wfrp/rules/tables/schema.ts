import { z } from 'zod';

import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '@/systems/wfrp/constants/characteristics';
import {
    WFRP_CONDITION_KEYS,
    WFRP_CONDITION_MAX_LEVEL,
    type WfrpConditionKey,
} from '@/systems/wfrp/constants/conditions';
import {
    SIGNED_EFFECT_LIMITS,
    SIGNED_EFFECTS_MAX,
} from '@/systems/wfrp/constants/table-effects';
import { isRoundsFormula } from '@/systems/wfrp/rules/combat/crit/rounds-formula';

export const TABLE_SLOTS = [
    'critHead',
    'critArm',
    'critBody',
    'critLeg',
    'miscastMinor',
    'miscastMajor',
    'wrath',
    'oops',
    'misfire',
    'downtimeEvent',
    'mutationPhysical',
    'mutationMental',
] as const;

/** Rolled duration: NdM with an optional flat or TB (Toughness Bonus) offset, e.g. 1d10-TB */
export const ROUNDS_DICE = /^\d{1,2}d\d{1,3}([+-](\d{1,3}|TB))?$/;

export type TableSlot = (typeof TABLE_SLOTS)[number];

export const MUTATION_SLOTS = [
    'mutationPhysical',
    'mutationMental',
] as const satisfies readonly TableSlot[];

export const FUMBLE_KINDS = [
    'loseAction',
    'loseMove',
    'slPenalty',
    'actLast',
    'weaponDamage',
    'legPenalty',
    'hitAlly',
    'noFire',
] as const;

export type FumbleKind = (typeof FUMBLE_KINDS)[number];

export const MARKER_KEYS = ['winded', 'disarmed', 'crippled', 'beaten', 'distracted'] as const;

export type TableEffect =
    | { type: 'damage'; amount: number }
    | { type: 'wounds'; amount: number }
    | { type: 'condition'; key: WfrpConditionKey; levels: number }
    | {
          type: 'marker';
          key: (typeof MARKER_KEYS)[number];
          rounds?: number;
          /** Dice with an optional `± TB`, rolled with the row; wins over `rounds` */
          roundsFormula?: string;
          roundsDice?: string;
      }
    | { type: 'fumble'; kind: FumbleKind }
    | { type: 'death' }
    | { type: 'characteristic'; key: CharacteristicKey; amount: number }
    | { type: 'move'; amount: number }
    | { type: 'maxWounds'; amount: number };

export type TableRow = {
    max: number;
    text?: string;
    effects: TableEffect[];
};

/** Critical Wound rolls climb past 100 with +10 per excess Wound (p171) */
export const CRIT_ROLL_CAP = 200;

const amount = z.number().int().min(1).max(20);

const EffectSchema = z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('damage'), amount }),
    z.strictObject({ type: z.literal('wounds'), amount }),
    z.strictObject({
        type: z.literal('condition'),
        key: z.enum(WFRP_CONDITION_KEYS),
        levels: z.number().int().min(1).max(WFRP_CONDITION_MAX_LEVEL),
    }),
    z.strictObject({
        type: z.literal('marker'),
        key: z.enum(MARKER_KEYS),
        rounds: z.number().int().min(1).max(20).optional(),
        roundsFormula: z
            .string()
            .max(20)
            .refine(isRoundsFormula, 'roundsFormula')
            .optional(),
        roundsDice: z.string().regex(ROUNDS_DICE).optional(),
    }),
    z.strictObject({ type: z.literal('fumble'), kind: z.enum(FUMBLE_KINDS) }),
    z.strictObject({ type: z.literal('death') }),
]);

export const RowSchema = z.strictObject({
    max: z.number().int().min(1).max(CRIT_ROLL_CAP),
    text: z.string().max(200).optional(),
    effects: z.array(EffectSchema).max(4),
});

const signed = (limit: number) =>
    z
        .number()
        .int()
        .min(-limit)
        .max(limit)
        .refine((n) => n !== 0);

const MutationEffectSchema = z.discriminatedUnion('type', [
    z.strictObject({
        type: z.literal('characteristic'),
        key: z.enum(CHARACTERISTIC_KEYS),
        amount: signed(SIGNED_EFFECT_LIMITS.characteristic),
    }),
    z.strictObject({
        type: z.literal('move'),
        amount: signed(SIGNED_EFFECT_LIMITS.move),
    }),
    z.strictObject({
        type: z.literal('maxWounds'),
        amount: signed(SIGNED_EFFECT_LIMITS.maxWounds),
    }),
]);

export const MutationRowSchema = z.strictObject({
    max: RowSchema.shape.max,
    text: RowSchema.shape.text,
    effects: z.array(MutationEffectSchema).max(SIGNED_EFFECTS_MAX),
});

const rowSchemaOf = (slot: TableSlot) =>
    ((MUTATION_SLOTS as readonly string[]).includes(slot)
        ? MutationRowSchema
        : RowSchema) as z.ZodType<TableRow>;

export const SLOT_EFFECTS: Record<TableSlot, readonly TableEffect['type'][]> = {
    critHead: ['damage', 'condition', 'marker', 'death'],
    critArm: ['damage', 'condition', 'marker', 'death'],
    critBody: ['damage', 'condition', 'marker', 'death'],
    critLeg: ['damage', 'condition', 'marker', 'death'],
    miscastMinor: ['wounds', 'condition'],
    miscastMajor: ['wounds', 'condition'],
    wrath: ['wounds', 'condition'],
    oops: ['wounds', 'condition', 'fumble'],
    misfire: ['wounds', 'condition', 'fumble'],
    downtimeEvent: ['wounds', 'condition'],
    mutationPhysical: ['characteristic', 'move', 'maxWounds'],
    mutationMental: ['characteristic', 'move', 'maxWounds'],
};

const slotRows = (slot: TableSlot) =>
    z
        .array(rowSchemaOf(slot))
        .min(1)
        .max(20)
        .superRefine((rows, ctx) => {
            if (rows.some((r, i) => i > 0 && r.max <= rows[i - 1].max))
                ctx.addIssue({
                    code: 'custom',
                    message: 'rules.validation.tablesOrder',
                });

            const critSlot = SLOT_EFFECTS[slot].includes('death');

            const last = rows[rows.length - 1].max;

            if (critSlot ? last < 100 : last !== 100)
                ctx.addIssue({
                    code: 'custom',
                    message: 'rules.validation.tablesLast',
                });

            if (
                rows.some((r) =>
                    r.effects.some((e) => !SLOT_EFFECTS[slot].includes(e.type))
                )
            )
                ctx.addIssue({
                    code: 'custom',
                    message: 'rules.validation.tablesEffect',
                });
        })
        .nullable()
        .optional();

export const TablesRulesSchema = z.strictObject(
    Object.fromEntries(TABLE_SLOTS.map((s) => [s, slotRows(s)])) as Record<
        TableSlot,
        ReturnType<typeof slotRows>
    >
);
