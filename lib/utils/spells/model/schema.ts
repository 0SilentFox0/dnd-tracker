import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { ZONE_MAX_ROUNDS } from '@/lib/constants/spells/spells';
import {
    GRAPPLED_BY_CASTER,
    TARGETING_BOUNDS,
} from '@/lib/constants/spells/spells';
import { FormulaSchema } from '@/lib/utils/abilities/schema/common';
import {
    NonRandomEffectSchema,
    RandomOfSchema,
    RUNTIME_EFFECTS,
    WhenSchema,
} from '@/lib/utils/abilities/schema/effects/effects';
import { REACTION_ON } from '@/lib/utils/abilities/schema/kinds';
import { SYSTEM_EFFECT_SCHEMAS } from '@/lib/utils/abilities/schema/system-effects';
import { freeOfAbilityOnlyKinds } from '@/lib/utils/spells/model/ability-only';
import {
    BurstSchema,
    CreateTerrainSchema,
    InputDiceSchema,
    InterruptCastSchema,
    MoveSelfSchema,
    NaturalWeaponSchema,
    PhantomSchema,
    SuppressConditionsSchema,
    TeleportSelfSchema,
    TierDiceSchema,
    TransformSchema,
    WeaponOverrideSchema,
} from '@/lib/utils/spells/model/fields/cast-effects';
import { GrantSpellSchema } from '@/lib/utils/spells/model/fields/grant-spell';
import {
    GRANT_CAST_COSTS,
    GrantAbilitySchema,
    GrantCastSchema,
    HitRiderSchema,
    InlineCastSchema,
    MoveSummonSchema,
} from '@/lib/utils/spells/model/fields/grants';
import {
    type SpellMagic,
    SpellMagicSchema,
} from '@/lib/utils/spells/model/fields/magic';
import {
    DisperseZonesSchema,
    MAP_EFFECT_SCHEMAS,
    SetWeatherSchema,
} from '@/lib/utils/spells/model/fields/map-effects';
import { SpellTargetFilterSchema } from '@/lib/utils/spells/model/fields/primitives';
import {
    SUMMON_INLINE_SIZES,
    SummonInlineSchema,
} from '@/lib/utils/spells/model/fields/summon-inline';
import {
    CastTargetingSchema,
    CastZoneSchema,
    SpellDiceSchema,
    SpellDieSidesSchema,
    SpellResolutionSchema,
    SpellTargetingSchema,
    SpellZoneSchema,
    TEMPLATE_SHAPES,
} from '@/lib/utils/spells/model/fields/targeting';
import {
    ATTACK_TARGET_ISSUE,
    attackNeedsEnemy,
    MAP_ANCHOR_ISSUE,
    mapEffectAnchorFits,
    UTILITY_EFFECT_SCHEMAS,
    UTILITY_ONLY_ISSUE,
    utilityOnlyKindsAllowed,
} from '@/lib/utils/spells/model/fields/utility-effects';
import { ZoneTriggerSchema } from '@/lib/utils/spells/model/zone/schema';
import {
    AnchoredZoneSchema,
    type ZoneEffect,
    type ZoneTrigger,
} from '@/lib/utils/spells/model/zone/schema';
import { ZONE_TERRAIN } from '@/lib/utils/spells/model/zone/schema-factory';

export { SUMMON_INLINE_SIZES, SummonInlineSchema };

export const SPELL_COSTS = [
    'action',
    'bonusAction',
    'reaction',
    'long',
] as const;

export type { AttributeEntry } from '@/lib/utils/spells/model/fields/attribute';
export {
    SPELL_MAGIC_KINDS,
    type SpellMagic,
    type SpellMagicKind,
    SpellMagicSchema,
} from '@/lib/utils/spells/model/fields/magic';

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

export {
    CastTargetingSchema,
    CastZoneSchema,
    GRANT_CAST_COSTS,
    GrantAbilitySchema,
    InlineCastSchema,
    SpellDiceSchema,
    SpellDieSidesSchema,
    SpellResolutionSchema,
    SpellTargetingSchema,
    SpellZoneSchema,
    TEMPLATE_SHAPES,
};
export type {
    CastZone,
    SpellTargetFilter,
    SpellZone,
} from '@/lib/utils/spells/model/fields/targeting';

export { TARGETING_BOUNDS, ZONE_MAX_ROUNDS };

export {
    AnchoredZoneSchema,
    ZONE_TERRAIN,
    type ZoneEffect,
    type ZoneTrigger,
    ZoneTriggerSchema,
};

export { GRAPPLED_BY_CASTER, SpellTargetFilterSchema };

export const RaceModifierSchema = z.object({
    raceId: z.string().min(1),
    percent: z.number().min(-100).max(200),
});

// a rule system's cast-time effect (e.g. a cure) as an option; checked against the system schemas, kept opaque to stay out of the OpenAPI size
const SystemOptionSchema = z.custom<z.infer<typeof NonRandomEffectSchema>>(
    (v) => SYSTEM_EFFECT_SCHEMAS.some((s) => s.safeParse(v).success)
);

const ChooseOneSchema = z.object({
    kind: z.literal('chooseOne'),
    options: z
        .array(
            z.union([
                NonRandomEffectSchema,
                GrantAbilitySchema,
                GrantCastSchema,
                SummonInlineSchema,
                TransformSchema,
                NaturalWeaponSchema,
                WeaponOverrideSchema,
                SuppressConditionsSchema,
                SetWeatherSchema,
                DisperseZonesSchema,
                SystemOptionSchema,
            ])
        )
        .min(2)
        .max(12),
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
    ...UTILITY_EFFECT_SCHEMAS,
    ...MAP_EFFECT_SCHEMAS,
] as const;

export const SPELL_ONLY_EFFECT_KINDS = SPELL_ONLY_EFFECTS.map(
    (s) => s.shape.kind.value
);

// system kinds (e.g. a cast-time Fortune gain) are read by the rule system's cast; the static type stays the base union
export const SpellEffectSchema = z
    .discriminatedUnion('kind', [
        ...RUNTIME_EFFECTS,
        RandomOfSchema,
        WhenSchema,
        ...SPELL_ONLY_EFFECTS,
    ])
    .refine(freeOfAbilityOnlyKinds);

export type SpellEffect = z.infer<typeof SpellEffectSchema>;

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
        /** Explicit price in actions; wins over the campaign rule */
        actionAmount: z.number().int().min(1).max(9).optional(),
        targeting: SpellTargetingSchema,
        resolution: SpellResolutionSchema,
        effects: z.array(SpellEffectSchema).max(LIST_LIMITS.parts),
        raceModifiers: z.array(RaceModifierSchema).max(LIST_LIMITS.parts),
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
    .refine(utilityOnlyKindsAllowed, UTILITY_ONLY_ISSUE)
    .refine(mapEffectAnchorFits, MAP_ANCHOR_ISSUE);

export type SpellCost = z.infer<typeof SpellCostSchema>;

export type SpellTargeting = z.infer<typeof SpellTargetingSchema>;

export type CastTargeting = z.infer<typeof CastTargetingSchema>;

export type SpellResolution = z.infer<typeof SpellResolutionSchema>;

export type RaceModifier = z.infer<typeof RaceModifierSchema>;

export type SpellDefinition = z.infer<typeof SpellDefinitionSchema>;
