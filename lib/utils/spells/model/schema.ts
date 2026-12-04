import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { EffectMarker } from '@/lib/constants/battle';
import { LIGHT_LEVELS } from '@/lib/constants/battle-light';
import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { MONSTER_SIZES } from '@/lib/constants/monster';
import {
    GRAPPLED_BY_CASTER,
    TARGETING_BOUNDS,
    ZONE_MAX_ROUNDS,
} from '@/lib/constants/spells';
import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';
import {
    DurationSchema,
    FormulaSchema,
} from '@/lib/utils/abilities/schema/common';
import {
    ConditionSchema,
    sizeRangeValid,
} from '@/lib/utils/abilities/schema/conditions';
import {
    BASE_EFFECTS,
    isBakedStat,
    NonRandomEffectSchema,
    RandomOfSchema,
    StaticEffectSchema,
    SummonScalingSchema,
    WhenSchema,
} from '@/lib/utils/abilities/schema/effects';
import { REACTION_ON } from '@/lib/utils/abilities/schema/kinds';
import { DICE_RE, SAVE_SOURCE_TAGS } from '@/lib/utils/abilities/schema/kinds';
import { nestedEffects } from '@/lib/utils/abilities/schema/nested-effects';
import { SYSTEM_EFFECT_SCHEMAS } from '@/lib/utils/abilities/schema/system-effects';
import { EntryRoundsSchema } from '@/lib/utils/spells/model/rounds-schema';

export const SPELL_COSTS = [
    'action',
    'bonusAction',
    'reaction',
    'long',
] as const;

export const SPELL_MAGIC_KINDS = [
    'petty',
    'arcane',
    'hedge',
    'witchcraft',
    'chaos',
    'blessing',
    'miracle',
] as const;

export type SpellMagicKind = (typeof SPELL_MAGIC_KINDS)[number];

export const AttributeEntrySchema = z.object({
    condition: z.string().min(1).max(40),
    levels: z.number().int().min(1).max(3).optional(),
    /** +1 level per N cast SL, at least 1 level */
    perSl: z.number().int().min(1).max(6).optional(),
    rounds: EntryRoundsSchema.optional(),
    /** Test key the bearer rolls at round end to shed the condition */
    endTest: z.string().max(40).optional(),
});

export type AttributeEntry = z.infer<typeof AttributeEntrySchema>;

export const SpellMagicSchema = z.object({
    cn: z.number().int().min(0).max(30),
    kind: z.enum(SPELL_MAGIC_KINDS),
    overcast: z.enum(['dice', 'targets']).nullable().default(null),
    attribute: z
        .union([
            AttributeEntrySchema,
            z.array(AttributeEntrySchema).min(1).max(4),
        ])
        .optional(),
    /** Damage is a magic missile: the caster's power bonus is added and the cast roll picks the hit location */
    missile: z.boolean().optional(),
    /** Armour (`ap`) or toughness and armour (`tbAp`) the damage ignores */
    ignore: z.enum(['ap', 'tbAp']).optional(),
    /** The cast roll's SL is added to the dice damage */
    slBonus: z.boolean().optional(),
    /** Characteristic whose bonus the flat damage or heal adds */
    scale: z
        .string()
        .regex(/^[a-z]{1,4}$/)
        .optional(),
});

export type SpellMagic = z.infer<typeof SpellMagicSchema>;

// stored spell key stays `slBonus`
export const degreeBonusOf = (magic: SpellMagic) => !!magic.slBonus;

export const SpellReactionOnSchema = z.object({
    on: z.enum(REACTION_ON),
    whose: z.enum(['self', 'ally']).optional(),
    attackKind: z.enum(['melee', 'ranged']).optional(),
});

export type SpellReactionOn = z.infer<typeof SpellReactionOnSchema>;

export const SpellLimitsSchema = z.object({
    perTurn: z.number().int().min(1).max(10).optional(),
    perRound: z.number().int().min(1).max(10).optional(),
    perBattle: z.number().int().min(1).max(20).optional(),
    cooldownRounds: z.number().int().min(1).max(10).optional(),
    recharge: z.union([z.literal(4), z.literal(5), z.literal(6)]).optional(),
});

export type SpellLimits = z.infer<typeof SpellLimitsSchema>;

export const SpellCastingTimeSchema = z.object({
    magic: SpellMagicSchema.optional(),
    rounds: z.number().int().min(2).max(144000).optional(),
    text: z.string().trim().min(1).max(500).optional(),
    trigger: z.string().trim().min(1).max(1000).optional(),
    reactionOn: SpellReactionOnSchema.optional(),
    limits: SpellLimitsSchema.optional(),
    exploding: z
        .object({
            max: z
                .union([z.number().int().min(0).max(10), FormulaSchema])
                .optional(),
        })
        .optional(),
});

export type SpellCastingTime = z.infer<typeof SpellCastingTimeSchema>;

export const SpellCostSchema = z.enum(SPELL_COSTS);

export const TEMPLATE_SHAPES = [
    'circle',
    'cube',
    'cone',
    'line',
    'cross',
    'emanation',
] as const;

export { TARGETING_BOUNDS, ZONE_MAX_ROUNDS };

const bounded = (key: keyof typeof TARGETING_BOUNDS) =>
    z
        .number()
        .int()
        .min(TARGETING_BOUNDS[key][0])
        .max(TARGETING_BOUNDS[key][1]);

const orFormula = <N extends z.ZodType>(n: N) => z.union([n, FormulaSchema]);

export const ZoneTriggerSchema = z.object({
    save: z.object({ ability: z.enum(ABILITY_KEYS) }).optional(),
    effects: z
        .array(z.discriminatedUnion('kind', [...BASE_EFFECTS, WhenSchema]))
        .max(4),
    pull: z.literal('centre').optional(),
    attack: z.literal('spell').optional(),
    saveHalf: z.literal(true).optional(),
});

export type ZoneTrigger = z.infer<typeof ZoneTriggerSchema>;

export type ZoneEffect = ZoneTrigger['effects'][number];

export const ZONE_TERRAIN = ['difficult', 'obscured', 'blocksSight'] as const;

const ZoneMoveSchema = z.object({
    feet: z.number().int().min(5).max(120),
    by: z.enum(['action', 'bonusAction', 'drift']),
});

const ZoneBarrierSchema = z.object({
    blocks: z.enum(['enter', 'exit', 'both']),
    who: z.union([
        z.enum(['enemies', 'all']),
        z.object({
            tags: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
        }),
    ]),
});

const zoneSchema = <N extends z.ZodType>(rounds: N) =>
    z
        .object({
            rounds: rounds.optional(),
            label: z.string().max(60).optional(),
            terrain: z.array(z.enum(ZONE_TERRAIN)).min(1).max(3).optional(),
            light: z.enum(LIGHT_LEVELS).optional(),
            side: z.enum(['enemies', 'all']).optional(),
            onEnter: ZoneTriggerSchema.optional(),
            onTurnStart: ZoneTriggerSchema.optional(),
            onExit: ZoneTriggerSchema.optional(),
            onTurnEnd: ZoneTriggerSchema.optional(),
            onRound: z
                .array(
                    ZoneTriggerSchema.extend({
                        round: z.number().int().min(1).max(20),
                    })
                )
                .min(1)
                .max(10)
                .optional(),
            onMove: ZoneTriggerSchema.extend({
                perFeet: z.number().int().min(5).max(30),
            }).optional(),
            move: ZoneMoveSchema.optional(),
            barrier: ZoneBarrierSchema.optional(),
            hidden: z.literal(true).optional(),
            consumeOnFire: z.literal(true).optional(),
            suppress: z.literal('magic').optional(),
        })
        .refine((z) => !(z.barrier && z.move), {
            message: 'spells.zone.barrierMove',
            path: ['barrier'],
        });

export const SpellZoneSchema = zoneSchema(orFormula(bounded('zoneRounds')));
export const CastZoneSchema = zoneSchema(bounded('zoneRounds'));

export type SpellZone = z.infer<typeof SpellZoneSchema>;
export type CastZone = z.infer<typeof CastZoneSchema>;

export const SpellTargetFilterSchema = z.object({
    creatureTypes: z
        .array(z.string().trim().min(1).max(40))
        .min(1)
        .max(10)
        .optional(),
    /** Rule-system target tags, any of which must hold (e.g. a creature trait) */
    tags: z.array(z.string().trim().min(1).max(40)).min(1).max(5).optional(),
    maxCr: z.number().min(0).max(30).optional(),
    maxCrPerLevel: z.number().min(0).max(5).optional(),
    movement: z.literal('fly').optional(),
    sizes: z
        .object({
            min: z.enum(MONSTER_SIZES).optional(),
            max: z.enum(MONSTER_SIZES).optional(),
        })
        .refine(sizeRangeValid, { message: 'abilities.validation.sizeRange' })
        .optional(),
    /** Conditions the target must carry, any of them; GRAPPLED_BY_CASTER is a special key */
    conditions: z
        .array(z.string().trim().min(1).max(40))
        .min(1)
        .max(6)
        .optional(),
    excludeCreatureTypes: z
        .array(z.string().trim().min(1).max(40))
        .min(1)
        .max(10)
        .optional(),
    requiresLineOfSight: z.literal(true).optional(),
});

export { GRAPPLED_BY_CASTER };

const filterField = SpellTargetFilterSchema.optional();

export type SpellTargetFilter = z.infer<typeof SpellTargetFilterSchema>;

const targetingSchema = <
    R extends z.ZodType,
    S extends z.ZodType,
    M extends z.ZodType,
    Z extends z.ZodType,
>(
    range: R,
    size: S,
    maxTargets: M,
    zone: Z
) =>
    z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('self') }),
        z.object({
            kind: z.literal('ally'),
            range: range.optional(),
            filter: filterField,
        }),
        z.object({
            kind: z.literal('enemy'),
            range: range.optional(),
            filter: filterField,
            projectiles: z.boolean().optional(),
        }),
        z.object({ kind: z.literal('allyDead'), range: range.optional() }),
        z.object({ kind: z.literal('allAlliesDead') }),
        z.object({
            kind: z.literal('area'),
            side: z.enum(['ally', 'enemy']),
            maxTargets,
            range: range.optional(),
            chain: z.boolean().optional(),
            filter: filterField,
            projectiles: z.boolean().optional(),
        }),
        z
            .object({
                kind: z.literal('template'),
                shape: z.enum(TEMPLATE_SHAPES),
                size,
                side: z.enum(['ally', 'enemy', 'all']),
                maxTargets,
                range: range.optional(),
                zone: zone.optional(),
                hollow: z.boolean().optional(),
                exact: z.boolean().optional(),
                filter: filterField,
            })
            .refine((t) => t.exact === undefined || t.shape === 'circle', {
                message: 'spellEditor.validation.exactCircleOnly',
                path: ['exact'],
            }),
        z.object({ kind: z.literal('allAllies') }),
        z.object({ kind: z.literal('allEnemies') }),
        z.object({ kind: z.literal('everyone') }),
    ]);

export const SpellTargetingSchema = targetingSchema(
    orFormula(bounded('range')),
    orFormula(bounded('size')),
    orFormula(bounded('maxTargets')),
    SpellZoneSchema
);

export const CastTargetingSchema = targetingSchema(
    bounded('range'),
    bounded('size'),
    bounded('maxTargets'),
    CastZoneSchema
);

export const SpellResolutionSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('auto') }),
    z.object({
        kind: z.literal('systemTest'),
        test: z.string().min(1).max(40),
        difficulty: z.string().max(20).optional(),
        opposed: z.boolean().optional(),
        onPass: z.enum(['none', 'half']).default('none'),
    }),
    z.object({
        kind: z.literal('save'),
        ability: z.enum(ABILITY_KEYS),
        orAbility: z.enum(ABILITY_KEYS).optional(),
        onSuccess: z.enum(['half', 'none']),
        tags: z.array(z.enum(SAVE_SOURCE_TAGS)).min(1).optional(),
        immunityAfterSave: z
            .object({
                rounds: z
                    .number()
                    .int()
                    .min(1)
                    .max(MAX_DURATION_ROUNDS)
                    .optional(),
                hours: z.number().int().min(1).max(24).optional(),
            })
            .refine((i) => i.rounds !== undefined || i.hours !== undefined, {
                message: 'spellEditor.validation.immunityDuration',
            })
            .optional(),
        saveModeIf: z
            .array(
                z.object({
                    if: ConditionSchema,
                    mode: z.enum(['advantage', 'disadvantage']),
                })
            )
            .min(1)
            .max(3)
            .optional(),
    }),
    z.object({
        kind: z.literal('attack'),
        halfOnMiss: z.literal(true).optional(),
    }),
]);

export const RaceModifierSchema = z.object({
    raceId: z.string().min(1),
    percent: z.number().min(-100).max(200),
});

export const SpellDiceSchema = z.number().int().min(0).max(40);

export const SpellDieSidesSchema = z.union([
    z.literal(4),
    z.literal(6),
    z.literal(8),
    z.literal(10),
    z.literal(12),
    z.literal(20),
]);

const InputDiceSchema = z.object({
    kind: z.literal('inputDice'),
    label: z.string().trim().min(1).max(40),
    max: z.number().int().min(1).max(40),
});

const attackNeedsEnemy = (d: {
    resolution: { kind: string };
    targeting: { kind: string };
}) =>
    d.resolution.kind !== 'attack' ||
    d.targeting.kind === 'enemy' ||
    d.targeting.kind === 'area';

const ATTACK_TARGET_ISSUE = {
    message: 'spellEditor.validation.attackTargets',
    path: ['resolution'],
};

const MoveSummonSchema = z.object({
    kind: z.literal('moveSummon'),
    feet: z.number().int().min(5).max(120).multipleOf(5),
});

export const InlineCastSchema = z
    .object({
        targeting: SpellTargetingSchema,
        resolution: SpellResolutionSchema,
        dice: z.number().int().min(0).max(40),
        dieSides: SpellDieSidesSchema.optional(),
        addAbilityMod: z.boolean().optional(),
        damageBonus: z.number().int().min(-20).max(40).optional(),
        effects: z.array(NonRandomEffectSchema).min(1).max(6),
        moveSummonFeet: MoveSummonSchema.shape.feet.optional(),
        anchorMarkId: z.string().min(1).max(40).optional(),
        perObjectFeet: z.number().int().min(5).max(60).optional(),
        auto: z
            .object({ on: z.enum(['attackAgainstMarked', 'damageToMarked']) })
            .optional(),
    })
    .refine(attackNeedsEnemy, ATTACK_TARGET_ISSUE);

export const GRANT_CAST_COSTS = ['action', 'bonusAction', 'reaction'] as const;

const GrantCastSchema = z.object({
    kind: z.literal('grantCast'),
    label: z.string().trim().min(1).max(60),
    cost: z.enum(GRANT_CAST_COSTS),
    uses: z.number().int().min(1).max(20).optional(),
    duration: DurationSchema,
    target: z.enum(['self', 'eventTarget']).optional(),
    cast: InlineCastSchema,
});

const HitRiderSchema = z.object({
    kind: z.literal('hitRider'),
    attackKind: z.enum(['melee', 'ranged', 'any']),
    extraDice: z.string().regex(DICE_RE),
    upcastDice: z.number().int().min(1).max(10).optional(),
    maxDice: z.number().int().min(1).max(30).optional(),
    damageType: z.string().trim().min(1).max(30),
    charges: z.number().int().min(1).max(10),
    consumeOnMiss: z.boolean().optional(),
    save: z
        .object({
            ability: z.enum(ABILITY_KEYS),
            onFail: z.array(NonRandomEffectSchema).min(1).max(3),
        })
        .optional(),
    expireAtTurnEnd: z.boolean().optional(),
    duration: DurationSchema,
    target: z.enum(['self', 'eventTarget']).optional(),
});

export const GrantAbilitySchema = z
    .object({
        kind: z.literal('grantAbility'),
        ability: AbilitySchema,
        target: z.enum(['self', 'targets']),
        duration: DurationSchema,
        useCasterDc: z.literal(true).optional(),
        consumeOnUse: z.literal(true).optional(),
        saveEnds: z.object({ ability: z.enum(ABILITY_KEYS) }).optional(),
        markers: z
            .array(
                z.enum([
                    EffectMarker.NO_BONUS_ACTION,
                    EffectMarker.NO_REACTION,
                    EffectMarker.SKIP_ACTION,
                    EffectMarker.ACTION_OR_BONUS,
                    EffectMarker.ONE_ATTACK,
                ])
            )
            .min(1)
            .max(5)
            .optional(),
        modifiers: z.array(StaticEffectSchema).min(1).max(6).optional(),
    })
    .superRefine((g, ctx) => {
        if (g.useCasterDc && !g.ability.save) {
            ctx.addIssue({
                code: 'custom',
                path: ['useCasterDc'],
                message: 'spellEditor.validation.grantCasterDcNoSave',
            });
        }

        if (g.ability.trigger.event !== 'passive') return;

        g.ability.effects.forEach((e, i) => {
            const nested = nestedEffects(e) ?? [e];

            if (
                nested.some(
                    (n) => n.kind === 'modifyStat' && isBakedStat(n.stat)
                )
            ) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['ability', 'effects', i],
                    message: 'spellEditor.validation.grantBakedStat',
                });
            }
        });
    });

const DamageTypeListSchema = z
    .array(z.string().trim().min(1).max(30))
    .min(1)
    .max(13);

const MoveSelfSchema = z.object({
    kind: z.literal('moveSelf'),
    to: z.literal('adjacentToTarget'),
});

const TeleportSelfSchema = z.object({
    kind: z.literal('teleportSelf'),
    feet: z.number().int().min(5).max(1000).multipleOf(5).optional(),
    passenger: z.literal(true).optional(),
});

const CreateTerrainSchema = z.object({
    kind: z.literal('createTerrain'),
    terrain: z.enum(['wall', 'difficult']),
    shape: z.enum(['cell', 'line', 'ring', 'dome']),
    cells: z.number().int().min(1).max(20),
    rounds: z.number().int().min(1).max(ZONE_MAX_ROUNDS),
    radiusFeet: z.number().int().min(5).max(60).optional(),
    blocksSight: z.boolean().optional(),
    blocksFire: z.literal(true).optional(),
    cover: z.enum(['half', 'threeQuarters']).optional(),
    segment: z
        .object({
            feet: z.number().int().min(1).max(60),
            ac: z.number().int().min(1).max(30),
            hp: FormulaSchema,
            vulnerable: DamageTypeListSchema.optional(),
            resistant: DamageTypeListSchema.optional(),
            immune: DamageTypeListSchema.optional(),
        })
        .optional(),
}).refine(
    (t) => !(['ring', 'dome'].includes(t.shape) && t.radiusFeet === undefined),
    { message: 'spells.terrain.radiusRequired', path: ['radiusFeet'] }
);

export const SuppressConditionsSchema = z.object({
    kind: z.literal('suppressConditions'),
    conditions: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
    rounds: z.number().int().min(1).max(MAX_DURATION_ROUNDS),
});

export const AnchoredZoneSchema = z.object({
    kind: z.literal('anchoredZone'),
    radiusFeet: z.number().int().min(5).max(60),
    side: z.enum(['enemies', 'allies', 'all']),
    excludeBearer: z.boolean().optional(),
    onEnter: ZoneTriggerSchema.optional(),
    onTurnStart: ZoneTriggerSchema.optional(),
    suppress: z.literal('magic').optional(),
    endsWhenStartOutside: z.boolean().optional(),
    duration: DurationSchema,
});

const BurstSchema = z.object({
    kind: z.literal('burst'),
    radiusFeet: z.number().int().min(5).max(60),
    dice: z.string().regex(DICE_RE),
    upcastDice: z.number().int().min(1).max(10).optional(),
    trigger: ZoneTriggerSchema,
});

export const SUMMON_INLINE_SIZES = [
    'tiny',
    'small',
    'medium',
    'large',
] as const;

const InlineAttackSchema = z.object({
    name: z.string().trim().min(1).max(60),
    attackBonus: z.number().int().min(-5).max(20),
    damageDice: z.string().regex(DICE_RE),
    damageType: z.string().trim().min(1).max(30),
    range: z.string().trim().min(1).max(20).optional(),
});

export const NaturalWeaponSchema = z
    .object({
        kind: z.literal('naturalWeapon'),
        attack: InlineAttackSchema.extend({
            ability: z.enum([...ABILITY_KEYS, 'spellcasting']).optional(),
            magical: z.boolean().optional(),
            type: z.enum(['melee', 'ranged']).optional(),
        }),
        target: z.enum(['self', 'targets']),
        duration: DurationSchema,
    })
    .strict();

const TIER_DICE_ITEM = z.union([z.string().regex(DICE_RE), z.literal('')]);

export const TierDiceSchema = z.union([
    z.string().regex(DICE_RE),
    z.tuple([TIER_DICE_ITEM, TIER_DICE_ITEM, TIER_DICE_ITEM, TIER_DICE_ITEM]),
]);

export const WeaponOverrideSchema = z
    .object({
        kind: z.literal('weaponOverride'),
        target: z.enum(['self', 'targets']),
        duration: DurationSchema,
        appliesTo: z.enum(['melee', 'ranged', 'all']),
        ability: z.enum([...ABILITY_KEYS, 'spellcasting']).optional(),
        die: TierDiceSchema.optional(),
        damageType: z.string().trim().min(1).max(30).optional(),
        extraDice: TierDiceSchema.optional(),
        attackBonus: z.number().int().min(-10).max(10).optional(),
        damageBonus: z.number().int().min(-10).max(10).optional(),
        upcastEvery: z.number().int().min(1).max(9).optional(),
        magical: z.literal(true).optional(),
        consumeOnUse: z.literal(true).optional(),
    })
    .strict();

export const SummonInlineSchema = z.object({
    kind: z.literal('summonInline'),
    name: z.string().trim().min(1).max(60),
    size: z.enum(SUMMON_INLINE_SIZES),
    ac: z.union([z.number().int().min(1).max(30), z.literal('spellDc')]),
    hp: z.number().int().min(1).max(500).nullable(),
    count: z.number().int().min(1).max(4),
    upcastEvery: z.number().int().min(1).max(9).optional(),
    attacks: z.array(InlineAttackSchema).max(6).optional(),
    multiattack: z.number().int().min(1).max(6).optional(),
    abilities: z.array(AbilitySchema).max(6).optional(),
    scaling: SummonScalingSchema.optional(),
    aura: z
        .object({
            radiusFeet: z.number().int().min(5).max(60),
            side: z.enum(['enemies', 'allies', 'all']),
            onEnter: ZoneTriggerSchema.optional(),
            onTurnStart: ZoneTriggerSchema.optional(),
        })
        .optional(),
    duration: DurationSchema,
});

export const TransformSchema = z
    .object({
        kind: z.literal('transform'),
        unitId: z.string().trim().min(1).max(64).optional(),
        options: z
            .array(z.string().trim().min(1).max(64))
            .min(2)
            .max(12)
            .optional(),
        pick: z
            .object({
                creatureType: z.string().trim().min(1).max(40).optional(),
                maxCr: z
                    .union([
                        z.number().min(0).max(30),
                        z.enum(['casterLevel', 'targetLevel']),
                    ])
                    .optional(),
            })
            .optional(),
        perTarget: z.literal(true).optional(),
        hpMode: z.enum(['pool', 'tempHp']).optional(),
        revertAtZero: z.literal(true),
        duration: DurationSchema,
    })
    .superRefine((e, ctx) => {
        if (e.options && e.unitId)
            ctx.addIssue({
                code: 'custom',
                path: ['options'],
                message: 'options and unitId are mutually exclusive',
            });

        if (e.perTarget && e.unitId)
            ctx.addIssue({
                code: 'custom',
                path: ['perTarget'],
                message: 'perTarget and unitId are mutually exclusive',
            });

        if (e.perTarget && !e.options && !e.pick)
            ctx.addIssue({
                code: 'custom',
                path: ['perTarget'],
                message: 'perTarget requires options or pick',
            });
    });

const GrantSpellSchema = z.object({
    kind: z.literal('grantSpell'),
    maxLevel: z.number().int().min(0).max(9),
    onOption: z.number().int().min(0).max(6).optional(),
    duration: DurationSchema,
});

const PhantomSchema = z.object({ kind: z.literal('phantom') });

const InterruptCastSchema = z.object({ kind: z.literal('interruptCast') });

const SheetEffectSchema = z.object({
    kind: z.literal('sheetEffect'),
    duration: z.object({
        amount: z.number().int().min(1).max(99),
        unit: z.enum(['minute', 'hour', 'day']),
    }),
    modifiers: z.array(StaticEffectSchema).max(6).optional(),
});

const AskDmSchema = z.object({ kind: z.literal('askDm') });

const ChooseOneSchema = z.object({
    kind: z.literal('chooseOne'),
    options: z
        .array(
            z.union([
                NonRandomEffectSchema,
                GrantAbilitySchema,
                SummonInlineSchema,
                TransformSchema,
                NaturalWeaponSchema,
                WeaponOverrideSchema,
            ])
        )
        .min(2)
        .max(7),
});

const SPELL_ONLY_EFFECTS = [
    ChooseOneSchema,
    InputDiceSchema,
    GrantCastSchema,
    HitRiderSchema,
    GrantAbilitySchema,
    MoveSelfSchema,
    TeleportSelfSchema,
    CreateTerrainSchema,
    SuppressConditionsSchema,
    AnchoredZoneSchema,
    BurstSchema,
    MoveSummonSchema,
    SummonInlineSchema,
    TransformSchema,
    NaturalWeaponSchema,
    WeaponOverrideSchema,
    GrantSpellSchema,
    PhantomSchema,
    InterruptCastSchema,
    SheetEffectSchema,
    AskDmSchema,
] as const;

export const SPELL_ONLY_EFFECT_KINDS = SPELL_ONLY_EFFECTS.map(
    (s) => s.shape.kind.value
);

// system kinds (e.g. a cast-time Fortune gain) are read by the rule system's cast; the static type stays the base union
export const SpellEffectSchema = z.discriminatedUnion('kind', [
    ...BASE_EFFECTS,
    ...(SYSTEM_EFFECT_SCHEMAS as unknown as typeof BASE_EFFECTS),
    RandomOfSchema,
    WhenSchema,
    ...SPELL_ONLY_EFFECTS,
]);

export type SpellEffect = z.infer<typeof SpellEffectSchema>;

export type SheetEffectSpellEffect = z.infer<typeof SheetEffectSchema>;

export const UTILITY_ONLY_KINDS: readonly string[] = ['sheetEffect', 'askDm'];

export const UTILITY_ONLY_ISSUE = {
    message: 'spellEditor.validation.utilityOnly',
    path: ['executionMode'],
};

export const utilityOnlyKindsAllowed = (d: {
    executionMode?: string | null;
    effects?: readonly { kind: string }[];
}): boolean =>
    d.executionMode === 'utility' ||
    !d.effects?.some((e) => UTILITY_ONLY_KINDS.includes(e.kind));

export type GrantCastEffect = z.infer<typeof GrantCastSchema>;

export type MoveSummonEffect = z.infer<typeof MoveSummonSchema>;

export type BurstEffect = z.infer<typeof BurstSchema>;

export type AnchoredZoneEffect = z.infer<typeof AnchoredZoneSchema>;

export type SummonInlineEffect = z.infer<typeof SummonInlineSchema>;

export type GrantSpellEffect = z.infer<typeof GrantSpellSchema>;

export type NaturalWeaponEffect = z.infer<typeof NaturalWeaponSchema>;

export type WeaponOverrideEffect = z.infer<typeof WeaponOverrideSchema>;

export type TierDice = z.infer<typeof TierDiceSchema>;

export type TransformEffect = z.infer<typeof TransformSchema>;

export type CreateTerrainEffect = z.infer<typeof CreateTerrainSchema>;

export type HitRiderEffect = z.infer<typeof HitRiderSchema>;

export type GrantAbilityEffect = z.infer<typeof GrantAbilitySchema>;

export type ChooseOneOption = Extract<
    SpellEffect,
    { kind: 'chooseOne' }
>['options'][number];

export type InlineCast = z.infer<typeof InlineCastSchema>;

export const SpellDefinitionSchema = z
    .object({
        executionMode: z.enum(['native', 'manual', 'utility']).optional(),
        dice: SpellDiceSchema,
        cost: SpellCostSchema,
        casting: SpellCastingTimeSchema.optional(),
        targeting: SpellTargetingSchema,
        resolution: SpellResolutionSchema,
        effects: z.array(SpellEffectSchema),
        raceModifiers: z.array(RaceModifierSchema),
        stackable: z.boolean().optional(),
        maxStacks: z.number().int().min(1).max(10).optional(),
        concentration: z.boolean().optional(),
        ritual: z.boolean().optional(),
        dieSides: SpellDieSidesSchema.optional(),
        upcastDice: z.number().int().min(0).max(10).optional(),
        upcastTargets: z.number().int().min(0).max(10).optional(),
        addAbilityMod: z.boolean().optional(),
        fixedDice: z.boolean().optional(),
        damageBonus: z.number().int().min(-20).max(40).optional(),
        perObjectFeet: z.number().int().min(5).max(60).optional(),
    })
    .refine(attackNeedsEnemy, ATTACK_TARGET_ISSUE)
    .refine(utilityOnlyKindsAllowed, UTILITY_ONLY_ISSUE);

export type SpellCost = z.infer<typeof SpellCostSchema>;

export type SpellTargeting = z.infer<typeof SpellTargetingSchema>;

export type CastTargeting = z.infer<typeof CastTargetingSchema>;

export type SpellResolution = z.infer<typeof SpellResolutionSchema>;

export type RaceModifier = z.infer<typeof RaceModifierSchema>;

export type SpellDefinition = z.infer<typeof SpellDefinitionSchema>;
