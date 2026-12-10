import { z } from 'zod';

import { CastObjectSchema, withCast } from '@/lib/utils/battle/kit/schema-only';
import { AttributeEntrySchema } from '@/lib/utils/spells/model/attribute-schema';
import { EntryRoundsSchema } from '@/lib/utils/spells/model/rounds-schema';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import { WFRP_TALENT_EFFECT_SCHEMAS } from '@/systems/wfrp/rules/ability-effects-talent';
import { SKILL_ADVANCE_KEY_RE } from '@/systems/wfrp/rules/characteristics/constants';
import { QualityRefSchema } from '@/systems/wfrp/rules/equipment/stats';
import {
    isSituation,
    isTestGroup,
} from '@/systems/wfrp/rules/percentile/test-groups';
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
            fire: z.literal(true).optional(),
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
    rangeFt: withCast(z.number().int().min(5).max(120)).optional(),
});

export const WfrpFortuneSchema = z.strictObject({
    kind: z.literal('wfrpFortune'),
    pool: z.enum(['fortune', 'fate']),
    gain: z.number().int().min(1).max(5),
    perSl: z.number().int().min(1).max(6).optional(),
    rounds: EntryRoundsSchema.optional(),
    onlyAtZero: z.literal(true).optional(),
});

const small = (min: number, max: number) =>
    z.number().refine((n) => Number.isInteger(n) && n >= min && n <= max);

const word = <T extends string>(...values: T[]) =>
    z.string().refine((v): v is T => values.includes(v as T));

const text = (max: number) =>
    z.string().refine((s) => s.length > 0 && s.length <= max);

/** Validated in full but published as `{}`: nested shapes would not fit the OpenAPI size budget */
const opaque = <S extends z.ZodType>(schema: S) =>
    z.custom<z.infer<S>>((v) => schema.safeParse(v).success);

const CasterCostSchema = z.strictObject({
    damage: z.string().min(1).max(20),
    per: z.literal('item'),
});

const IfCleanSchema = z.strictObject({
    testMod: z.strictObject({
        test: z.literal('*'),
        sl: z.number().int().min(1).max(3),
    }),
    rounds: z.number().int().min(1).max(3),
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
        casterCost: opaque(CasterCostSchema).optional(),
        ifClean: opaque(IfCleanSchema).optional(),
    })
    .refine(
        (e) =>
            typeof e.conditions === 'string'
                ? CLEANSE_WORDS.includes(e.conditions)
                : e.conditions.every((k) =>
                      (WFRP_CONDITION_KEYS as readonly string[]).includes(k)
                  ),
        {
            message: 'validation.invalid',
            path: ['conditions'],
        }
    );

const TestSchema = z.strictObject({
    test: z.string().min(1).max(40),
    difficulty: z.string().min(1).max(20).optional(),
    by: z.literal('caster').optional(),
});

export const WfrpCritSchema = z
    .strictObject({
        kind: z.literal('wfrpCrit'),
        op: word('heal', 'stabilise'),
        count: small(1, 3).optional(),
        perSl: small(1, 6).optional(),
        rounds: opaque(EntryRoundsSchema).optional(),
    })
    .refine((e) => (e.op === 'stabilise') === (e.rounds !== undefined), {
        message: 'validation.invalid',
        path: ['rounds'],
    });

export const WfrpCorruptionSchema = z.strictObject({
    kind: z.literal('wfrpCorruption'),
    delta: z.number().refine((n) => Number.isInteger(n) && n !== 0 && Math.abs(n) <= 3),
    perSl: small(1, 6).optional(),
    test: opaque(TestSchema).optional(),
    onFumble: z
        .strictObject({
            roll: z.literal('1d10'),
            who: z.literal('casterAndTargets'),
        })
        .optional(),
});

export const AILMENT_KINDS = ['festering', 'disease'] as const;

export const WfrpAilmentSchema = z.strictObject({
    kind: z.literal('wfrpAilment'),
    ailment: word(...AILMENT_KINDS),
    op: word('inflict', 'cure'),
    label: text(60).optional(),
    when: word('wounded').optional(),
    test: opaque(TestSchema).optional(),
    count: small(1, 3).optional(),
    perSl: small(1, 6).optional(),
    casterCost: opaque(CasterCostSchema).optional(),
});

export const WfrpSlaySchema = z.strictObject({
    kind: z.literal('wfrpSlay'),
    ifZeroWounds: z.literal(true).optional(),
    noRaise: z.literal(true).optional(),
});

/** The spell turns on its caster: the dice (+ the cast's SL) land as Wounds, no Toughness or armour */
export const WfrpBackfireSchema = z.strictObject({
    kind: z.literal('wfrpBackfire'),
    damage: text(20),
    plusSl: z.literal(true).optional(),
});

export const WfrpMartyrSchema = z.strictObject({ kind: z.literal('wfrpMartyr') });

export const WfrpInvisibleSchema = z.strictObject({ kind: z.literal('wfrpInvisible') });

export const WfrpAttackGateSchema = z.strictObject({
    kind: z.literal('wfrpAttackGate'),
    test: text(40),
    difficulty: text(20).optional(),
});

export const WfrpArmourWearSchema = z.strictObject({
    kind: z.literal('wfrpArmourWear'),
    amount: small(1, 3),
    material: word('soft').optional(),
    location: word('random'),
});

const OnFailSchema = z.strictObject({
    condition: z.string().min(1).max(40),
    levels: small(1, 3).optional(),
});

export const WfrpOnCritTakenSchema = z.strictObject({
    kind: z.literal('wfrpOnCritTaken'),
    test: text(40),
    difficulty: text(20).optional(),
    onFail: opaque(z.array(OnFailSchema).min(1).max(3)),
});

export const WfrpTestModSchema = z
    .strictObject({
        kind: z.literal('wfrpTestMod'),
        test: z
            .string()
            .refine(
                (v) =>
                    v === '*' || SKILL_ADVANCE_KEY_RE.test(v) || isTestGroup(v)
            ),
        sl: withCast(z.number().int().min(-6).max(6)).optional(),
        advantage: z.enum(['advantage', 'disadvantage']).optional(),
        difficultyStep: z.number().int().min(-3).max(3).optional(),
        target: z.enum(['self', 'allAllies', 'allEnemies']).optional(),
        rangeFt: withCast(z.number().int().min(5).max(600)).optional(),
        when: z.string().refine(isSituation).optional(),
        unitsSl: z.literal(true).optional(),
        exceptSpec: z.array(z.string().min(1).max(40)).min(1).max(4).optional(),
        vsMark: z.string().min(1).max(40).optional(),
    })
    .refine(
        (e) =>
            e.sl !== undefined ||
            e.advantage !== undefined ||
            e.difficultyStep !== undefined ||
            e.unitsSl !== undefined,
        { message: 'abilities.validation.testModEmpty' }
    );

export const WfrpSuffocateSchema = z.strictObject({
    kind: z.literal('wfrpSuffocate'),
});

const VariantExtraSchema = z.union([WfrpArmourWearSchema, WfrpSuffocateSchema]);

/** A lore variant picked at cast (`chooseOne` option): flat damage bonus, extra conditions, ignored metal armour, no damage, extra effects */
export const WfrpCastVariantSchema = z.strictObject({
    kind: z.literal('wfrpCastVariant'),
    bonus: small(1, 10).optional(),
    attribute: opaque(
        z.union([AttributeEntrySchema, z.array(AttributeEntrySchema).min(1).max(2)])
    ).optional(),
    ignore: word('metalAp').optional(),
    noDamage: z.literal(true).optional(),
    extra: opaque(z.array(VariantExtraSchema).min(1).max(2)).optional(),
});

export const WfrpChannelGainSchema = z.strictObject({
    kind: z.literal('wfrpChannelGain'),
    perWounds: z.number().int().min(1).max(6),
});

export const WfrpNoFortuneSchema = z.strictObject({
    kind: z.literal('wfrpNoFortune'),
});

export const WfrpIgnoreConditionModsSchema = z.strictObject({
    kind: z.literal('wfrpIgnoreConditionMods'),
    scope: z.enum(['all', 'mental']),
});

export const WfrpRerollSchema = z.strictObject({
    kind: z.literal('wfrpReroll'),
    on: z.enum(['failedTest', 'critInflicted']),
    mode: z.enum(['reroll', 'keepBetter']),
});

export const WfrpAdvantageDrainSchema = z.strictObject({
    kind: z.literal('wfrpAdvantageDrain'),
    rangeFt: withCast(z.number().int().min(5).max(600)),
});

const OnHitSchema = z.strictObject({
    remove: z.array(z.enum(WFRP_CONDITION_KEYS)).min(1).max(4).optional(),
    block: z.array(z.enum(WFRP_CONDITION_KEYS)).min(1).max(4).optional(),
});

export const WfrpDenyAdvantageSchema = z.strictObject({
    kind: z.literal('wfrpDenyAdvantage'),
    attackerTags: z.array(z.string().trim().min(1).max(30)).min(1).max(4),
});

export const WfrpWeaponQualitySchema = z
    .strictObject({
        kind: z.literal('wfrpWeaponQuality'),
        appliesTo: z.enum(['melee', 'ranged', 'all', 'unarmed']),
        qualities: z.array(QualityRefSchema).min(1).max(8).optional(),
        castSl: z.union([z.number().int().min(0).max(30), CastObjectSchema]).optional(),
        damage: z.union([z.string().min(1).max(60), CastObjectSchema]).optional(),
        damageMode: z.enum(['add', 'set']).optional(),
        ignoreAp: z.literal(true).optional(),
        magical: z.literal(true).optional(),
        onHit: opaque(OnHitSchema).optional(),
    })
    .refine(
        (e) =>
            e.qualities !== undefined ||
            e.damage !== undefined ||
            e.ignoreAp !== undefined ||
            e.magical !== undefined ||
            e.onHit !== undefined,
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
        healWounds: z.number().int().min(1).max(4).optional(),
        coinsMult: z.literal(2).optional(),
    })
    .refine(
        (e) =>
            e.sl !== undefined ||
            e.unitsSl !== undefined ||
            e.coins !== undefined ||
            e.altSkills !== undefined ||
            e.healWounds !== undefined ||
            e.coinsMult !== undefined,
        { message: 'abilities.validation.downtimeModEmpty' }
    )
    .refine(
        (e) =>
            e.endeavour === 'earn' ||
            (e.coins === undefined &&
                e.altSkills === undefined &&
                e.coinsMult === undefined),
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
    WfrpCritSchema,
    WfrpCorruptionSchema,
    WfrpAilmentSchema,
    WfrpSlaySchema,
    WfrpBackfireSchema,
    WfrpMartyrSchema,
    WfrpInvisibleSchema,
    WfrpAttackGateSchema,
    WfrpArmourWearSchema,
    WfrpOnCritTakenSchema,
    WfrpNoFortuneSchema,
    WfrpSuffocateSchema,
    WfrpCastVariantSchema,
    WfrpChannelGainSchema,
    WfrpIgnoreConditionModsSchema,
    WfrpAdvantageDrainSchema,
    WfrpRerollSchema,
    WfrpWeaponQualitySchema,
    WfrpDenyAdvantageSchema,
    WfrpSpellListSchema,
    WfrpDowntimeModSchema,
    ...WFRP_TALENT_EFFECT_SCHEMAS,
] as const;

export type WfrpReroll = z.infer<typeof WfrpRerollSchema>;

export type WfrpEffect = z.infer<(typeof WFRP_EFFECT_SCHEMAS)[number]>;
