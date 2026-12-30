import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { SCALE_ID_RE } from '@/lib/utils/abilities/schema/kinds';
import { HP_CHANGE_KINDS } from '@/lib/utils/characters/hp';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { MAX_MANA } from '@/lib/utils/rules/magic-layers/defaults';
import { SCALE_LIMIT } from '@/lib/utils/rules/scales/constants';
import { skillKeySchema } from '@/lib/utils/rules/systems/skill-key-schema';

const characterIds = z.array(z.string().min(1).max(100)).min(1).max(50);

const d20Roll = z.object({ useInspiration: z.boolean().optional() });

export const restSchema = z.object({
    kind: z.enum(['short', 'long', 'close', 'session']),
    characterIds,
});

export type RestInput = z.infer<typeof restSchema>;

const difficulty = z.string().max(40).optional();

const extra = boundedRecord(z.unknown(), LIST_LIMITS.parts).optional();

export const sheetRollSchema = z.union([
    d20Roll.extend({
        kind: z.literal('check'),
        skill: skillKeySchema,
    }),
    d20Roll.extend({
        kind: z.literal('check'),
        ability: z.enum(ABILITY_KEYS),
    }),
    d20Roll.extend({
        kind: z.literal('save'),
        ability: z.enum(ABILITY_KEYS),
    }),
    d20Roll.extend({
        kind: z.literal('attack'),
        attackId: z.string().min(1).max(200),
    }),
    d20Roll.extend({
        kind: z.literal('damage'),
        attackId: z.string().min(1).max(200),
        crit: z.boolean().optional(),
    }),
    z
        .object({
            kind: z.literal('test'),
            characteristic: z.string().max(40),
            difficulty,
            extra,
        })
        .strict(),
    z
        .object({
            kind: z.literal('test'),
            skill: z.string().max(60),
            spec: z.string().max(60).optional(),
            difficulty,
            extra,
        })
        .strict(),
]);

export type SheetRollInput = z.infer<typeof sheetRollSchema>;

export const experienceSchema = z.object({
    characterIds,
    amount: z
        .number()
        .int()
        .min(-1_000_000)
        .max(1_000_000)
        .refine((n) => n !== 0, 'rest.validation.xpZero'),
    split: z.boolean().default(false),
    note: z.string().trim().max(200).optional(),
});

export type ExperienceInput = z.infer<typeof experienceSchema>;

export const resourcesEditSchema = z
    .object({
        hp: z.number().int().min(0).max(9999).optional(),
        tempHp: z.number().int().min(0).max(999).optional(),
        hpChange: z
            .object({
                kind: z.enum(HP_CHANGE_KINDS),
                amount: z.number().int().min(1).max(9999),
            })
            .optional(),
        exhaustion: z
            .number()
            .int()
            .min(0)
            .max(CONDITION_LIMITS.levels)
            .optional(),
        dead: z.boolean().optional(),
        pools: boundedRecord(
            z.number().int().min(0).max(99),
            LIST_LIMITS.parts,
            40
        ).optional(),
        reset: z.literal(true).optional(),
        charges: boundedRecord(
            z.number().int().min(0).max(MAX_MANA),
            LIST_LIMITS.keys,
            z.string().min(1).max(300)
        ).optional(),
        slotsSpent: boundedRecord(
            z.number().int().min(0).max(99),
            10,
            z.string().regex(/^([1-9]|pact)$/)
        ).optional(),
        scales: boundedRecord(
            z.number().int().min(-SCALE_LIMIT).max(SCALE_LIMIT),
            LIST_LIMITS.parts,
            z.string().regex(SCALE_ID_RE)
        ).optional(),
        /** The whole list of prepared copies, keyed `<level>:<spellId>` */
        copies: boundedRecord(
            z.number().int().min(0).max(99),
            LIST_LIMITS.keys,
            z.string().regex(/^[1-9]:.{1,200}$/)
        ).optional(),
    })
    .refine(
        (b) => Object.values(b).some((v) => v !== undefined),
        'rest.validation.emptyPatch'
    );

export const utilityCastSchema = z.object({
    spellId: z.string().min(1),
    castLevel: z.number().int().min(0).max(SPELL_RANK_CAP).optional(),
    ritual: z.literal(true).optional(),
    /** A way of paying other than the default one of the level */
    slotKey: z
        .string()
        .regex(/^(pay|hp):([0-9]|10)$/)
        .optional(),
    targetCharacterIds: z.array(z.string().min(1)).min(1).max(20).optional(),
    question: z.string().trim().max(500).optional(),
    travel: z
        .object({
            markerId: z.string().min(1).max(100),
            companionIds: z.array(z.string().min(1)).max(20).optional(),
        })
        .optional(),
});

export type UtilityCastInput = z.infer<typeof utilityCastSchema>;

export type ResourcesEditInput = z.infer<typeof resourcesEditSchema>;
