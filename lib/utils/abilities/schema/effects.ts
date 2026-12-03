import { z } from 'zod';

import {
    AbilityTargetSchema,
    AmountSchema,
    DurationSchema,
    FlatSchema,
    FormulaSchema,
} from './common';
import { ConditionSchema } from './conditions';
import { flagBase } from './flag-base';
import {
    ATTACK_KINDS,
    CONDITION_ENDS_ON,
    CONDITION_KEY_RE,
    CUNNING_ACTION_KEYS,
    CUSTOM_CONDITION_KEY_RE,
    type CustomConditionKey,
    DAMAGE_FILTER_KINDS,
    DICE_RE,
    FORCED_ACTIONS,
    LEAVE_MAP_MODES,
    MANEUVERS,
    MOVEMENT_MODES,
    RESTRICTED_ACTION_KINDS,
    ROLL_STATS,
    SAVE_SOURCE_TAGS,
    SENSE_FLAG_KEYS,
    STAT_KEYS,
    statFlag,
    type StatKey,
} from './kinds';
import { MODULE_EFFECT_SCHEMAS } from './module-effects';
import { SYSTEM_EFFECT_SCHEMAS, type SystemEffect } from './system-effects';
import { SYSTEM_FLAG_SCHEMAS } from './system-flags';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { DND_SKILLS } from '@/lib/constants/skills';

export {
    type AnyConditionKey,
    BAKED_STATS,
    CONDITION_KEY_RE,
    CONDITION_KEYS,
    type ConditionImmunityKey,
    type CustomConditionKey,
    DYNAMIC_STATS,
    isBakedStat,
    isStaticEffect,
    STAT_KEYS,
    type StatKey,
    TIMED_STATS,
} from './kinds';

const target = { target: AbilityTargetSchema.optional() };

const timed = { ...target, duration: DurationSchema.optional() };

const AT_LEAST_TIMED = ['armor', 'speed'] as const;

export const DiceBonusSchema = z.string().regex(/^[+-]?\d+d\d+$/);

const hasValue = (e: {
    flat?: unknown;
    percent?: unknown;
    roll?: unknown;
}) => e.flat !== undefined || e.percent !== undefined || e.roll !== undefined;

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

const ModifyStatSchema = z
    .object({
        kind: z.literal('modifyStat'),
        stat: z.enum(STAT_KEYS),
        flat: FlatSchema.optional(),
        percent: FlatSchema.optional(),
        atLeast: z.number().int().min(1).max(120).optional(),
        attackKind: z.enum(ATTACK_KINDS).optional(),
        saveAbility: z.enum(ABILITY_KEYS).optional(),
        skill: z.enum(DND_SKILLS).optional(),
        checkAbility: z.enum(ABILITY_KEYS).optional(),
        roll: DiceBonusSchema.optional(),
        spellLevels: z.array(z.number().int().min(1).max(9)).min(1).optional(),
        until: z.literal('turnEnd').optional(),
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

const DamageBonusSchema = z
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

export const AbilityKeySchema = z.enum(ABILITY_KEYS);

export const AnyConditionSchema = z.string().regex(CONDITION_KEY_RE);

export const CustomConditionKeySchema = z
    .string()
    .regex(CUSTOM_CONDITION_KEY_RE) as unknown as z.ZodType<CustomConditionKey>;

const DndSkillSchema = z.enum(DND_SKILLS);

const SkillsOrAll = z.union([z.literal('all'), z.array(DndSkillSchema).min(1)]);

const AbilitiesOrAll = z.union([
    z.literal('all'),
    z.array(AbilityKeySchema).min(1),
]);

const creatureTypeList = z
    .array(z.string().trim().min(1).max(40))
    .min(1)
    .max(10);

// Editor text/select inputs emit strings; numeric ones become numbers
const asNumberText = (v: unknown) =>
    typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;

const FlagSchema = z.discriminatedUnion('flag', [
    z.object({
        ...flagBase,
        flag: z.literal('sense'),
        sense: z.enum(SENSE_FLAG_KEYS),
        range: z.number().int().min(5).max(1000),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('advantage'),
        attackKind: z.enum([...ATTACK_KINDS, 'all']),
        attackAbility: AbilityKeySchema.optional(),
        againstId: z.string().optional(),
        consumeOn: z.literal('ownAttack').optional(),
        until: z.literal('turnEnd').optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('disadvantage'),
        consumeOn: z.literal('ownAttack').optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('disadvantageForAttackers'),
        vsCreatureTypes: creatureTypeList.optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('advantageForAttackers'),
        vsCreatureTypes: creatureTypeList.optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('guaranteedHit') }),
    z.object({ ...flagBase, flag: z.literal('healMaximize') }),
    z.object({ ...flagBase, flag: z.literal('noHealing') }),
    z.object({ ...flagBase, flag: z.literal('revealed') }),
    z.object({
        ...flagBase,
        flag: z.literal('resistance'),
        damageType: z.string().min(1),
        percent: z
            .number()
            .min(-100)
            .max(100)
            .refine((n) => n !== 0),
        attackKind: z.enum(ATTACK_KINDS).optional(),
        school: z.string().min(1).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('spellAbsorb'),
        school: z.string().min(1),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('castSpellOnHit'),
        spellIds: z.array(z.string().min(1)).min(1),
        attackKind: z.enum(ATTACK_KINDS).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('spellImmunity'),
        spellIds: z.array(z.string().min(1)).min(1).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('counterAttack'),
        // old records may hold "magic" — spells never trigger retaliation
        attackKinds: z.preprocess(
            (v) => (Array.isArray(v) ? v.filter((k) => k !== 'magic') : v),
            z.array(z.enum(ATTACK_KINDS))
        ),
        bonusPercent: z.number().min(0),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('thorns'),
        damage: z.number().int().min(1).max(500),
        damageType: z.string().min(1),
        attackKinds: z.array(z.enum(ATTACK_KINDS)).min(1),
        whileTempHp: z.boolean().optional(),
        upcastDamage: z.number().int().min(1).max(100).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('spellTargeting'),
        mode: z.enum(['area', 'all']),
        spellIds: z.array(z.string().min(1)).min(1).optional(),
        school: z.string().min(1).optional(),
        maxTargets: z.number().int().min(2).optional(),
        maxLevel: z.number().int().min(1).max(9).optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('attackHitsAllEnemies') }),
    z.object({ ...flagBase, flag: z.literal('seeEnemyHp') }),
    z.object({
        ...flagBase,
        flag: z.literal('lifesteal'),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('multiTargetFalloff'),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('chainShot'),
        jumps: z.number().int().min(1).max(5),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({ ...flagBase, flag: z.literal('strikeAndReturn') }),
    z.object({
        ...flagBase,
        flag: z.literal('damageReduction'),
        amount: z.preprocess(
            asNumberText,
            z.union([z.number().int().min(1).max(100), z.string().regex(DICE_RE)])
        ),
        damageTypes: z
            .array(z.string().trim().min(1).max(40))
            .min(1)
            .max(13)
            .optional(),
        perTurn: z.preprocess((v) => (v === '1' ? 1 : v), z.literal(1)).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('damageThreshold'),
        value: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('extraSummons'),
        count: z.number().int().min(1).max(5),
        spellIds: z.array(z.string().min(1)).min(1).optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('piercingShot') }),
    z.object({
        ...flagBase,
        flag: z.literal('fireWave'),
        percent: z.number().int().min(1).max(100),
        size: z.number().int().min(5).max(120),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('banishSummons'),
        percent: z.number().int().min(1).max(100),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('saveAdvantage'),
        abilities: AbilitiesOrAll,
        vsSpells: z.boolean().optional(),
        vsTags: z.array(z.enum(SAVE_SOURCE_TAGS)).min(1).optional(),
        vsCreatureTypes: z
            .array(z.string().trim().min(1).max(60))
            .min(1)
            .max(20)
            .optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('saveDisadvantage'),
        abilities: AbilitiesOrAll,
        vsTags: z.array(z.enum(SAVE_SOURCE_TAGS)).min(1).optional(),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('autoFailSave'),
        abilities: z.array(AbilityKeySchema).min(1),
    }),
    z.object({
        ...flagBase,
        flag: z.literal('checkAdvantage'),
        skills: SkillsOrAll,
    }),
    z.object({
        ...flagBase,
        flag: z.literal('checkDisadvantage'),
        skills: SkillsOrAll,
    }),
    z.object({ ...flagBase, flag: z.literal('autoCritAdjacent') }),
    z.object({ ...flagBase, flag: z.literal('proneDefense') }),
    z.object({ ...flagBase, flag: z.literal('twoWeaponFighting') }),
    z.object({ ...flagBase, flag: z.literal('evasion') }),
    z.object({
        ...flagBase,
        flag: z.literal('cunningAction'),
        actions: z.array(z.enum(CUNNING_ACTION_KEYS)).min(1).optional(),
    }),
    z.object({ ...flagBase, flag: z.literal('critImmunity') }),
    z.object({ ...flagBase, flag: z.literal('passesWalls') }),
    z.object({ ...flagBase, flag: z.literal('ignoreDifficultTerrain') }),
    z.object({ ...flagBase, flag: z.literal('noSpellcasting') }),
    z.object({
        ...flagBase,
        flag: z.literal('conditionImmunity'),
        conditions: z.union([
            z.literal('all'),
            z
                .array(
                    z.union([
                        AnyConditionSchema,
                        z.enum(['fear', 'berserk', 'charm']),
                    ])
                )
                .min(1),
        ]),
    }),
    ...SYSTEM_FLAG_SCHEMAS,
]);

const NoteSchema = z.object({
    kind: z.literal('note'),
    text: z.string().min(1),
});

const GrantActionSchema = z
    .object({
        kind: z.literal('grantAction'),
        extraActions: z.number().int().min(1).optional(),
        only: z.array(z.enum(RESTRICTED_ACTION_KINDS)).min(1).optional(),
        itemAttacks: z.number().int().min(1).max(4).optional(),
        free: z.literal(true).optional(),
        refreshAction: z.boolean().optional(),
        refreshBonusAction: z.boolean().optional(),
        refreshReaction: z.boolean().optional(),
        ...target,
    })
    .refine(
        (e) =>
            e.extraActions ||
            e.itemAttacks ||
            e.refreshAction ||
            e.refreshBonusAction ||
            e.refreshReaction,
        {
            message: 'abilities.validation.emptyAction',
        }
    )
    .refine((e) => !e.only || !!e.extraActions, {
        path: ['only'],
        message: 'abilities.validation.onlyNeedsExtraActions',
    });

const delayField = z
    .number({
        error: (iss) =>
            iss.input === undefined ? 'validation.spellDelayPair' : undefined,
    })
    .int()
    .min(5)
    .max(120)
    .multipleOf(5);

const DealDamageSchema = z.object({
    kind: z.literal('dealDamage'),
    amount: AmountSchema,
    damageType: z.string().min(1).optional(),
    killIfHpAtMost: z.number().int().min(1).max(10000).optional(),
    falloff: z.array(z.number().min(0).max(100)).min(1).optional(),
    byDistance: z
        .array(
            z.object({
                maxFeet: z.number().int().min(5).max(600).multipleOf(5),
                dice: z.string().regex(DICE_RE),
            })
        )
        .min(2)
        .max(6)
        .refine(
            (r) => r.every((x, i) => i === 0 || x.maxFeet > r[i - 1].maxFeet),
            { message: 'abilities.validation.distanceMustGrow' }
        )
        .optional(),
    delayIfBeyond: z
        .object({ feet: delayField, perRoundFeet: delayField })
        .optional(),
    ...target,
});

const HealSchema = z.object({
    kind: z.literal('heal'),
    amount: AmountSchema,
    revive: z.boolean().optional(),
    unlessDamagedBy: z.array(z.string().min(1)).min(1).optional(),
    ...target,
});

const TempHpSchema = z.object({
    kind: z.literal('tempHp'),
    amount: AmountSchema,
    upcastAmount: z.number().int().min(1).max(100).optional(),
    ...target,
});

const DotSchema = z.object({
    kind: z.literal('dot'),
    damagePerRound: AmountSchema,
    damageType: z.string().min(1),
    duration: DurationSchema,
    linkedToCondition: z.literal(true).optional(),
    ...target,
});

const HotSchema = z.object({
    kind: z.literal('hot'),
    healPerRound: AmountSchema,
    temp: z.literal(true).optional(),
    duration: DurationSchema,
    ...target,
});

const BerserkSchema = z.object({
    kind: z.literal('berserk'),
    damageBonusPercent: z.number().min(0).max(300),
    duration: DurationSchema,
    affectsHeroes: z.boolean().optional(),
    ...target,
});

const CharmSchema = z.object({
    kind: z.literal('charm'),
    duration: DurationSchema,
    affectsHeroes: z.boolean().optional(),
    ...target,
});

const SaveTallySchema = z.object({
    successes: z.number().int().min(1).max(5),
    failures: z.number().int().min(1).max(5),
    onFail: z
        .array(
            z.object({
                condition: z.union([
                    AnyConditionSchema,
                    CustomConditionKeySchema,
                ]),
                rounds: z
                    .number()
                    .int()
                    .min(1)
                    .max(MAX_DURATION_ROUNDS)
                    .optional(),
            })
        )
        .max(2)
        .optional(),
});

export type SaveTally = z.infer<typeof SaveTallySchema>;

const ApplyConditionSchema = z.object({
    kind: z.literal('applyCondition'),
    condition: z.union([AnyConditionSchema, CustomConditionKeySchema]),
    duration: DurationSchema,
    levels: z.number().int().min(1).max(6).optional(),
    saveEnds: z
        .object({
            ability: AbilityKeySchema,
            tally: SaveTallySchema.optional(),
        })
        .optional(),
    percent: z.number().int().min(1).max(100).optional(),
    breakOnDamage: z.boolean().optional(),
    breakOnDamageFrom: z.literal('sourceSide').optional(),
    onlyIfAffected: z.boolean().optional(),
    escapeDc: z
        .union([z.literal(true), z.number().int().min(5).max(30)])
        .optional(),
    endsOn: z.array(z.enum(CONDITION_ENDS_ON)).min(1).max(1).optional(),
    ...target,
});

const RestoreSpellSlotSchema = z.object({
    kind: z.literal('restoreSpellSlot'),
    count: z.number().int().min(1),
    ...target,
});

const RestoreSpellSlotLevelsSchema = z.object({
    kind: z.literal('restoreSpellSlotLevels'),
    budget: z.union([z.number().int().min(1), FormulaSchema]),
    maxSlotLevel: z.number().int().min(1).max(9),
});

const DrainSpellSlotSchema = z.object({
    kind: z.literal('drainSpellSlot'),
    count: z.number().int().min(1),
    ...target,
});

const CleanseSchema = z.object({
    kind: z.literal('cleanse'),
    includeConditions: z.boolean().optional(),
    includeBuffs: z.boolean().optional(),
    ...target,
});

const RemoveMarkSchema = z.object({
    kind: z.literal('removeMark'),
    markId: z.string().min(1),
    ...target,
});

export const EffectMatchSchema = z.union([
    z.literal('grant'),
    z
        .object({
            condition: z.string().min(1).optional(),
            markId: z.string().min(1).optional(),
        })
        .refine((m) => !!m.condition || !!m.markId),
]);

export type EffectMatch = z.infer<typeof EffectMatchSchema>;

const RepeatSaveSchema = z.object({
    kind: z.literal('repeatSave'),
    target: AbilityTargetSchema,
    match: EffectMatchSchema,
});

const EndEffectSchema = z.object({
    kind: z.literal('endEffect'),
    target: AbilityTargetSchema,
    match: EffectMatchSchema,
});

const ForcedActionSchema = z.object({
    kind: z.literal('forcedAction'),
    action: z.enum(FORCED_ACTIONS),
    ...target,
});

const BreakConcentrationSchema = z.object({
    kind: z.literal('breakConcentration'),
    save: z.object({ ability: AbilityKeySchema }).optional(),
    ...target,
});

const GuardSchema = z.object({
    kind: z.literal('guard'),
    percent: z.number().int().min(1).max(100),
    duration: DurationSchema,
    ...target,
});

export const SummonScalingSchema = z
    .object({
        hp: z.string().max(80).optional(),
        ac: z.string().max(80).optional(),
        attackBonus: z.string().max(80).optional(),
        damage: z.string().max(80).optional(),
        attacks: z.string().max(80).optional(),
    })
    .strict();

export type SummonScaling = z.infer<typeof SummonScalingSchema>;

const SummonSchema = z
    .object({
        kind: z.literal('summon'),
        group: z.string().min(1).optional(),
        tier: z.number().int().min(1).max(7).optional(),
        unitId: z.string().min(1).optional(),
        count: z.number().int().min(1).max(10).optional(),
        scaling: SummonScalingSchema.optional(),
        duration: DurationSchema.optional(),
        startCondition: z.string().min(1).optional(),
        endsWithCaster: z.literal(true).optional(),
    })
    .refine((e) => !!e.unitId || (!!e.group && e.tier !== undefined), {
        message: 'abilities.validation.needUnitOrGroup',
    });

const RaiseDeadSchema = z.object({
    kind: z.literal('raiseDead'),
    hpPercent: z.number().int().min(1).max(100),
    ...target,
});

const MaxHpBoostSchema = z
    .object({
        kind: z.literal('maxHpBoost'),
        amount: AmountSchema,
        upcastAmount: z.number().int().min(1).max(100).optional(),
        reduce: z.literal(true).optional(),
        fromDamageDealt: z.literal(true).optional(),
        duration: DurationSchema.optional(),
        ...target,
    })
    .refine(
        (e) =>
            e.reduce === true ||
            (e.fromDamageDealt === undefined && e.duration === undefined),
        {
            message: 'abilities.validation.reduceOnly',
            path: ['reduce'],
        }
    );

const HelpSchema = z.object({ kind: z.literal('help'), ...target });

const PushSchema = z.object({
    kind: z.literal('push'),
    feet: z.number().int().min(5).max(60).multipleOf(5),
    from: z.literal('caster'),
    mode: z.enum(['away', 'toward', 'toCell']).optional(),
    teleport: z.literal(true).optional(),
    ...target,
});

const CopySpellBuffsSchema = z.object({
    kind: z.literal('copySpellBuffs'),
    ...target,
});

const MarkSchema = z.object({
    kind: z.literal('mark'),
    markId: z.string().min(1),
    positive: z.boolean().optional(),
    duration: DurationSchema,
    amount: AmountSchema.optional(),
    ...target,
});

export type Maneuver = (typeof MANEUVERS)[number];

const ManeuverSchema = z.object({
    kind: z.literal('maneuver'),
    maneuver: z.enum(MANEUVERS),
    percentOfAttack: z.number().int().min(1).max(500),
});

const MovementModeSchema = z.object({
    kind: z.literal('movementMode'),
    mode: z.enum(MOVEMENT_MODES),
    feet: z.number().int().min(5).max(300).multipleOf(5).optional(),
    ...timed,
});

const LeaveMapSchema = z.object({
    kind: z.literal('leaveMap'),
    mode: z.enum(LEAVE_MAP_MODES),
    duration: DurationSchema,
    escape: z
        .object({
            ability: AbilityKeySchema,
            dc: z.number().int().min(5).max(30),
        })
        .optional(),
    dot: z
        .object({ amount: AmountSchema, damageType: z.string().min(1) })
        .optional(),
    ...target,
});

const EmitLightSchema = z.object({
    kind: z.literal('emitLight'),
    bright: z.number().int().min(0).max(120),
    dim: z.number().int().min(0).max(120),
    ...timed,
});

export const BASE_EFFECTS = [
    ModifyStatSchema,
    DamageBonusSchema,
    FlagSchema,
    NoteSchema,
    GrantActionSchema,
    DealDamageSchema,
    HealSchema,
    TempHpSchema,
    DotSchema,
    HotSchema,
    BerserkSchema,
    CharmSchema,
    ApplyConditionSchema,
    RestoreSpellSlotSchema,
    RestoreSpellSlotLevelsSchema,
    DrainSpellSlotSchema,
    CleanseSchema,
    MarkSchema,
    RemoveMarkSchema,
    CopySpellBuffsSchema,
    GuardSchema,
    SummonSchema,
    RaiseDeadSchema,
    MaxHpBoostSchema,
    ManeuverSchema,
    HelpSchema,
    PushSchema,
    MovementModeSchema,
    EmitLightSchema,
    LeaveMapSchema,
    RepeatSaveSchema,
    EndEffectSchema,
    ForcedActionSchema,
    BreakConcentrationSchema,
    ...MODULE_EFFECT_SCHEMAS,
] as const;

export const StaticEffectSchema = z.discriminatedUnion('kind', [
    ModifyStatSchema,
    DamageBonusSchema,
    FlagSchema,
]);

export const NonRandomEffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
]);

export const RandomOfSchema = z
    .object({
        kind: z.literal('randomOf'),
        options: z.array(NonRandomEffectSchema).min(2),
        weights: z.array(z.number().int().min(1).max(20)).optional(),
    })
    .refine((e) => !e.weights || e.weights.length === e.options.length, {
        path: ['weights'],
        message: 'abilities.validation.weightsLength',
    });

export const WhenSchema = z.object({
    kind: z.literal('when'),
    if: ConditionSchema,
    then: z.array(NonRandomEffectSchema).min(1).max(4),
    else: z.array(NonRandomEffectSchema).max(4).optional(),
    ...target,
});

export const BaseEffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
    RandomOfSchema,
    WhenSchema,
]);

// system kinds exist at runtime only: the static Effect type stays the spell-compatible base union (see AnyEffect)
export const EffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
    ...(SYSTEM_EFFECT_SCHEMAS as unknown as typeof BASE_EFFECTS),
    RandomOfSchema,
    WhenSchema,
]) as unknown as typeof BaseEffectSchema;

export type Effect = z.infer<typeof BaseEffectSchema>;

export type AnyEffect = Effect | SystemEffect;

export type NonRandomEffect = z.infer<typeof NonRandomEffectSchema>;

export type EffectKind = AnyEffect['kind'];

export type StaticEffect = Extract<
    Effect,
    { kind: 'modifyStat' | 'damageBonus' | 'flag' }
>;

export type FlagEffect = Extract<Effect, { kind: 'flag' }>;

export type FlagKey = FlagEffect['flag'];
