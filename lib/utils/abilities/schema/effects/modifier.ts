import { z } from 'zod';

import { timed } from './base';
import { LinkedToConditionSchema } from './state';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import {
    FlatSchema,
    ScaleIdSchema,
} from '@/lib/utils/abilities/schema/common';
import {
    ATTACK_KINDS,
    DAMAGE_FILTER_KINDS,
    ROLL_STATS,
    STAT_KEYS,
    statFlag,
    type StatKey,
} from '@/lib/utils/abilities/schema/kinds';
import { skillKeySchema } from '@/lib/utils/rules/systems/skill-key-schema';

const AT_LEAST_TIMED = ['armor', 'speed'] as const;

const DiceBonusSchema = z.string().regex(/^[+-]?\d+d\d+$/);

const hasValue = (e: { flat?: unknown; percent?: unknown; roll?: unknown }) =>
    e.flat !== undefined || e.percent !== undefined || e.roll !== undefined;

function atLeastAllowed(e: {
    stat: StatKey;
    atLeast?: number;
    duration?: unknown;
}): boolean {
    if ((ABILITY_KEYS as readonly string[]).includes(e.stat))
        return (e.atLeast ?? 0) <= 30;

    return (
        (AT_LEAST_TIMED as readonly string[]).includes(e.stat) &&
        e.duration !== undefined
    );
}

export const ModifyStatSchema = z
    .object({
        kind: z.literal('modifyStat'),
        stat: z.enum(STAT_KEYS),
        /** Which scale; only for `stat: 'scale'` */
        scale: ScaleIdSchema.optional(),
        flat: FlatSchema.optional(),
        percent: FlatSchema.optional(),
        atLeast: z.number().int().min(1).max(120).optional(),
        attackKind: z.enum(ATTACK_KINDS).optional(),
        saveAbility: z.enum(ABILITY_KEYS).optional(),
        skill: skillKeySchema.optional(),
        checkAbility: z.enum(ABILITY_KEYS).optional(),
        roll: DiceBonusSchema.optional(),
        spellLevels: z
            .array(z.number().int().min(1).max(SPELL_RANK_CAP))
            .max(LIST_LIMITS.parts)
            .min(1)
            .optional(),
        until: z.literal('turnEnd').optional(),
        linkedToCondition: LinkedToConditionSchema.optional(),
        ...timed,
    })
    .refine((e) => hasValue(e) || e.atLeast !== undefined, {
        message: 'abilities.validation.needValue',
    })
    .refine(
        (e) =>
            e.atLeast === undefined ||
            (e.flat === undefined && e.percent === undefined),
        { message: 'abilities.validation.atLeastNoFlat', path: ['atLeast'] }
    )
    .refine((e) => e.atLeast === undefined || atLeastAllowed(e), {
        message: 'abilities.validation.atLeastScope',
        path: ['atLeast'],
    })
    .refine(
        (e) =>
            !statFlag(e.stat, 'numericOnly') ||
            ((e.flat === undefined || typeof e.flat === 'number') &&
                (e.percent === undefined || typeof e.percent === 'number')),
        { message: 'abilities.validation.numericStatOnly', path: ['flat'] }
    )
    .refine(
        (e) =>
            e.roll === undefined ||
            (ROLL_STATS as readonly string[]).includes(e.stat),
        { message: 'abilities.validation.rollStat', path: ['roll'] }
    )
    .refine((e) => e.stat !== 'scale' || e.scale !== undefined, {
        message: 'abilities.validation.scaleRequired',
        path: ['scale'],
    })
    .refine((e) => e.stat !== 'scale' || e.percent === undefined, {
        message: 'abilities.validation.scaleNoPercent',
        path: ['percent'],
    })
    .refine(
        (e) =>
            e.stat === 'checkBonus' ||
            (e.skill === undefined && e.checkAbility === undefined),
        { message: 'abilities.validation.checkOnly', path: ['skill'] }
    );

const SpellRollFlatSchema = z.object({
    spellRoll: z
        .number()
        .int()
        .min(-500)
        .max(500)
        .refine((n) => n !== 0),
});

export const DamageBonusSchema = z
    .object({
        kind: z.literal('damageBonus'),
        filter: z.object({
            kind: z.enum(DAMAGE_FILTER_KINDS),
            school: z.string().min(1).optional(),
            ability: z.enum(ABILITY_KEYS).optional(),
        }),
        flat: z.union([FlatSchema, SpellRollFlatSchema]).optional(),
        percent: FlatSchema.optional(),
        roll: DiceBonusSchema.optional(),
        perMark: z.string().min(1).optional(),
        ...timed,
    })
    .refine(hasValue, { message: 'abilities.validation.needFlatOrPercent' });
