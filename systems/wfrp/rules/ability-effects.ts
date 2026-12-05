import { z } from 'zod';

import { CastObjectSchema, withCast } from '@/lib/utils/abilities/schema/cast-value';
import { EntryRoundsSchema } from '@/lib/utils/spells/model/rounds-schema';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import { SKILL_ADVANCE_KEY_RE } from '@/systems/wfrp/rules/characteristics/constants';
import { QualityRefSchema } from '@/systems/wfrp/rules/equipment/stats';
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
} from '@/systems/wfrp/rules/trait-kinds';

export const WfrpApValueSchema = withCast(z.number().int().min(0).max(12));

export const WfrpRatingSchema = withCast(z.number().int().min(1).max(10));

const ap = WfrpApValueSchema;

const WfrpArmourSchema = z.strictObject({
    kind: z.literal('wfrpArmour'),
    head: ap,
    body: ap,
    arm: ap,
    leg: ap,
});

const WfrpWardSchema = z.strictObject({
    kind: z.literal('wfrpWard'),
    value: WfrpRatingSchema,
    vs: z
        .strictObject({
            magical: z.literal(true).optional(),
            ranged: z.literal(true).optional(),
        })
        .optional(),
});

const WfrpSizeSchema = z.strictObject({
    kind: z.literal('wfrpSize'),
    size: z.enum(TRAIT_SIZES),
});

const WfrpPsychologySchema = z.strictObject({
    kind: z.literal('wfrpPsychology'),
    psychology: z.enum(PSYCHOLOGY_KINDS),
    value: WfrpRatingSchema,
});

const WfrpPassionSchema = z
    .strictObject({
        kind: z.literal('wfrpPassion'),
        passion: z.enum(PASSION_KINDS),
        group: z.string().trim().min(1).max(PASSION_GROUP_MAX).optional(),
    })
    .refine(
        (e) => GROUP_PASSIONS.includes(e.passion) === (e.group !== undefined),
        {
            message: 'abilities.validation.traitPassionGroup',
            path: ['group'],
        }
    );

const WfrpAttackSchema = z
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

const WfrpTalentSchema = z.strictObject({
    kind: z.literal('wfrpTalent'),
    talent: z.enum(TALENT_KINDS),
});

const WfrpCreatureSchema = z.strictObject({
    kind: z.literal('wfrpCreature'),
    trait: z.enum(CREATURE_TRAITS),
    rating: z.number().int().min(1).max(10).optional(),
});

const WfrpRegenerateSchema = z.strictObject({
    kind: z.literal('wfrpRegenerate'),
});

export const WfrpCastModSchema = z.strictObject({
    kind: z.literal('wfrpCastMod'),
    direction: z.enum(['incoming', 'outgoing', 'dispel']),
    sl: withCast(
        z
            .number()
            .int()
            .min(-6)
            .max(6)
            .refine((n) => n !== 0)
    ),
    target: z.enum(['self', 'allAllies', 'allEnemies']).optional(),
});

export const WfrpFortuneSchema = z.strictObject({
    kind: z.literal('wfrpFortune'),
    pool: z.enum(['fortune', 'fate']),
    gain: z.number().int().min(1).max(5),
    perSl: z.number().int().min(1).max(6).optional(),
    rounds: EntryRoundsSchema.optional(),
});

const CLEANSE_WORDS: readonly string[] = ['any', 'psychology'];

/** `conditions` is a key list or one of `any` / `psychology`; checked by the refine, not the JSON schema, to stay compact in OpenAPI */
export const WfrpCleanseSchema = z
    .strictObject({
        kind: z.literal('wfrpCleanse'),
        conditions: z.union([z.string(), z.array(z.string()).min(1).max(6)]),
        levels: z.union([z.number().int().min(1).max(5), z.literal('all')]),
        perSl: z.number().int().min(1).max(6).optional(),
        affects: z.enum(['self', 'targets']),
    })
    .refine(
        (e) =>
            typeof e.conditions === 'string'
                ? CLEANSE_WORDS.includes(e.conditions)
                : e.conditions.every((k) =>
                      (WFRP_CONDITION_KEYS as readonly string[]).includes(k)
                  ),
        {
            message: 'abilities.validation.cleanseConditions',
            path: ['conditions'],
        }
    );

export const WfrpTestModSchema = z
    .strictObject({
        kind: z.literal('wfrpTestMod'),
        test: z.string().refine((v) => v === '*' || SKILL_ADVANCE_KEY_RE.test(v)),
        sl: withCast(z.number().int().min(-6).max(6)).optional(),
        advantage: z.enum(['advantage', 'disadvantage']).optional(),
        difficultyStep: z.number().int().min(-3).max(3).optional(),
        target: z.enum(['self', 'allAllies', 'allEnemies']).optional(),
        rangeFt: withCast(z.number().int().min(5).max(600)).optional(),
    })
    .refine(
        (e) =>
            e.sl !== undefined ||
            e.advantage !== undefined ||
            e.difficultyStep !== undefined,
        { message: 'abilities.validation.testModEmpty' }
    );

export const WfrpWeaponQualitySchema = z
    .strictObject({
        kind: z.literal('wfrpWeaponQuality'),
        appliesTo: z.enum(['melee', 'ranged', 'all', 'unarmed']),
        qualities: z.array(QualityRefSchema).min(1).max(8).optional(),
        damage: z.union([z.string().min(1).max(60), CastObjectSchema]).optional(),
        damageMode: z.enum(['add', 'set']).optional(),
        ignoreAp: z.literal(true).optional(),
        magical: z.literal(true).optional(),
    })
    .refine(
        (e) =>
            e.qualities !== undefined ||
            e.damage !== undefined ||
            e.ignoreAp !== undefined ||
            e.magical !== undefined,
        { message: 'abilities.validation.weaponQualityEmpty' }
    );

export const WfrpSpellListSchema = z.strictObject({
    kind: z.literal('wfrpSpellList'),
    spellLists: z.array(z.string().trim().min(1).max(60)).min(1).max(4),
});

export const WfrpDowntimeModSchema = z
    .strictObject({
        kind: z.literal('wfrpDowntimeMod'),
        endeavour: z.enum(['earn', 'train', 'tend', 'any']),
        skill: z.string().regex(SKILL_ADVANCE_KEY_RE).optional(),
        sl: z
            .number()
            .int()
            .min(-3)
            .max(3)
            .refine((n) => n !== 0)
            .optional(),
        unitsSl: z.literal(true).optional(),
        coins: z.number().int().min(1).max(20).optional(),
        altSkills: z
            .array(z.string().regex(SKILL_ADVANCE_KEY_RE))
            .min(1)
            .max(4)
            .optional(),
    })
    .refine(
        (e) =>
            e.sl !== undefined ||
            e.unitsSl !== undefined ||
            e.coins !== undefined ||
            e.altSkills !== undefined,
        { message: 'abilities.validation.downtimeModEmpty' }
    )
    .refine(
        (e) =>
            e.endeavour === 'earn' ||
            (e.coins === undefined && e.altSkills === undefined),
        {
            message: 'abilities.validation.downtimeModEarnOnly',
            path: ['endeavour'],
        }
    );

export const WFRP_EFFECT_SCHEMAS = [
    WfrpArmourSchema,
    WfrpWardSchema,
    WfrpSizeSchema,
    WfrpPsychologySchema,
    WfrpPassionSchema,
    WfrpAttackSchema,
    WfrpTalentSchema,
    WfrpCreatureSchema,
    WfrpRegenerateSchema,
    WfrpTestModSchema,
    WfrpCastModSchema,
    WfrpFortuneSchema,
    WfrpCleanseSchema,
    WfrpWeaponQualitySchema,
    WfrpSpellListSchema,
    WfrpDowntimeModSchema,
] as const;

export type WfrpEffect = z.infer<(typeof WFRP_EFFECT_SCHEMAS)[number]>;
