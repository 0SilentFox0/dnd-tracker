import { z } from 'zod';

import { withCast } from '@/lib/utils/battle/kit/schema-only';
import {
    BREATH_KINDS,
    CREATURE_TRAITS,
    GROUP_PASSIONS,
    PASSION_GROUP_MAX,
    PASSION_KINDS,
    PSYCHOLOGY_KINDS,
    TALENT_KINDS,
    TRAIT_ATTACKS,
    TRAIT_SIZES,
} from '@/systems/wfrp/rules/traits/kinds';

export const WfrpApValueSchema = withCast(z.number().int().min(0).max(12));

export const WfrpRatingSchema = withCast(z.number().int().min(1).max(10));

const ap = WfrpApValueSchema;

export const WfrpArmourSchema = z.strictObject({
    kind: z.literal('wfrpArmour'),
    head: ap,
    body: ap,
    arm: ap,
    leg: ap,
});

export const WfrpWardSchema = z.strictObject({
    kind: z.literal('wfrpWard'),
    value: WfrpRatingSchema,
    vs: z
        .strictObject({
            magical: z.literal(true).optional(),
            ranged: z.literal(true).optional(),
            fire: z.literal(true).optional(),
        })
        .optional(),
});

export const WfrpSizeSchema = z.strictObject({
    kind: z.literal('wfrpSize'),
    size: z.enum(TRAIT_SIZES),
});

export const WfrpPsychologySchema = z.strictObject({
    kind: z.literal('wfrpPsychology'),
    psychology: z.enum(PSYCHOLOGY_KINDS),
    value: WfrpRatingSchema,
    ignoreImmunity: z.array(z.literal('undead')).min(1).max(1).optional(),
});

export const WfrpPassionSchema = z
    .strictObject({
        kind: z.literal('wfrpPassion'),
        passion: z.enum(PASSION_KINDS),
        group: z.string().trim().min(1).max(PASSION_GROUP_MAX).optional(),
        slAfterKill: z.literal(2).optional(),
        fury: z.literal(true).optional(),
    })
    .refine(
        (e) => GROUP_PASSIONS.includes(e.passion) === (e.group !== undefined),
        {
            message: 'abilities.validation.traitPassionGroup',
            path: ['group'],
        }
    )
    .refine((e) => e.slAfterKill === undefined || e.passion === 'hatred', {
        message: 'validation.invalid',
        path: ['slAfterKill'],
    })
    .refine((e) => e.fury === undefined || e.passion === 'frenzy', {
        message: 'validation.invalid',
        path: ['fury'],
    });

export const WfrpAttackSchema = z
    .strictObject({
        kind: z.literal('wfrpAttack'),
        attack: z.enum(TRAIT_ATTACKS),
        damage: z.number().int().min(0).max(30),
        rangeFt: z.number().int().min(5).max(600).optional(),
        magical: z.literal(true).optional(),
        breath: z.enum(BREATH_KINDS).optional(),
        free: z.literal(true).optional(),
    })
    .refine(
        (e) =>
            e.rangeFt === undefined ||
            e.attack === 'breath' ||
            e.attack === 'ranged',
        {
            message: 'abilities.validation.traitRangeOnlyBreathRanged',
            path: ['rangeFt'],
        }
    );

export const WfrpTalentSchema = z.strictObject({
    kind: z.literal('wfrpTalent'),
    talent: z.enum(TALENT_KINDS),
});

export const WfrpCreatureSchema = z.strictObject({
    kind: z.literal('wfrpCreature'),
    trait: z.enum(CREATURE_TRAITS),
    rating: z.number().int().min(1).max(10).optional(),
});

export const WfrpRegenerateSchema = z.strictObject({
    kind: z.literal('wfrpRegenerate'),
});
