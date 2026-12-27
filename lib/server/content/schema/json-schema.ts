import { z, type ZodType } from 'zod';

import 'server-only';
import '@/lib/server/systems/registry';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SYSTEM_HERO_SCHEMAS } from '@/lib/schemas/characters/systems-hero';
import {
    UnitSpellcastingSchema,
    UnitSpellGrantSchema,
    UnitStatblockSchema,
} from '@/lib/schemas/content/units';
import { factorOneOf } from '@/lib/server/content/schema/factor-one-of';
import { systemContentKinds } from '@/lib/server/systems/lookup';
import {
    AbilitySchema,
    LimitsSchema,
} from '@/lib/utils/abilities/schema/ability';
import { CastObjectSchema } from '@/lib/utils/abilities/schema/cast-value';
import {
    AbilityTargetSchema,
    AmountSchema,
    DurationSchema,
    FlatSchema,
    FormulaSchema,
    ScaleSchema,
} from '@/lib/utils/abilities/schema/common';
import { ConditionSchema } from '@/lib/utils/abilities/schema/conditions';
import {
    AnyConditionSchema,
    EffectSchema,
    NonRandomEffectSchema,
} from '@/lib/utils/abilities/schema/effects/effects';
import { LinkedToConditionSchema } from '@/lib/utils/abilities/schema/effects/state';
import { AbilityKeySchema } from '@/lib/utils/abilities/schema/flags/flag';
import { SYSTEM_EFFECT_SCHEMAS } from '@/lib/utils/abilities/schema/system-effects';
import { TriggerSchema } from '@/lib/utils/abilities/schema/triggers';
import { ArmorStatsSchema } from '@/lib/utils/artifacts/armor-stats';
import { WeaponStatsSchema } from '@/lib/utils/artifacts/weapon-stats';
import { SpellFxSchema } from '@/lib/utils/battle/fx/spell-fx-schema';
import { capitalize } from '@/lib/utils/common/format/text';
import { ItemStatsSchema } from '@/lib/utils/items/item-stats';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';
import { allConditionKeys } from '@/lib/utils/rules/systems/lookup';
import { AttributeEntrySchema } from '@/lib/utils/spells/model/fields/attribute';
import {
    NaturalWeaponSchema,
    SuppressConditionsSchema,
    TransformSchema,
    WeaponOverrideSchema,
} from '@/lib/utils/spells/model/fields/cast-effects';
import { GrantCastSchema } from '@/lib/utils/spells/model/fields/grants';
import {
    GrantAbilitySchema,
    SpellCastingTimeSchema,
    SpellCostSchema,
    SpellEffectSchema,
    SpellResolutionSchema,
    SpellTargetFilterSchema,
    SpellTargetingSchema,
    SummonInlineSchema,
    ZoneTriggerSchema,
} from '@/lib/utils/spells/model/schema';
import { ZoneEffectSchema } from '@/lib/utils/spells/model/zone/schema';

export const pascal = (s: string) =>
    s
        .split(/[^a-zA-Z0-9]+/)
        .filter(Boolean)
        .map(capitalize)
        .join('');

type Entry = readonly [ZodType, string];

// the discriminator value lives in _zod.propValues; refined members (summon) have no .shape
export const effectKind = (s: ZodType) => {
    const [kind] = s._zod.propValues?.kind ?? [];

    if (typeof kind !== 'string')
        throw new Error('Effect schema has no kind literal');

    return kind;
};

const CORE_SHARED_SCHEMAS: ReadonlyArray<Entry> = [
    [AbilitySchema, 'Ability'],
    [SYSTEM_HERO_SCHEMAS.spellGrantPolicy, 'SpellGrantPolicy'],
    [SpellCastingTimeSchema, 'SpellCastingTime'],
    [SpellCostSchema, 'SpellCost'],
    [SpellResolutionSchema, 'SpellResolution'],
    [SpellTargetingSchema, 'SpellTargeting'],
    [SpellTargetFilterSchema, 'SpellTargetFilter'],
    [ZoneTriggerSchema, 'ZoneTrigger'],
    [ZoneEffectSchema, 'ZoneEffect'],
    [TriggerSchema, 'Trigger'],
    [ConditionSchema, 'Condition'],
    [LimitsSchema, 'AbilityLimits'],
    [EffectSchema, 'Effect'],
    [SpellEffectSchema, 'SpellEffect'],
    [GrantAbilitySchema, 'SpellEffect.grantAbility'],
    [SummonInlineSchema, 'SpellEffect.summonInline'],
    [TransformSchema, 'SpellEffect.transform'],
    [NaturalWeaponSchema, 'SpellEffect.naturalWeapon'],
    [GrantCastSchema, 'SpellEffect.grantCast'],
    [WeaponOverrideSchema, 'SpellEffect.weaponOverride'],
    [SuppressConditionsSchema, 'SpellEffect.suppressConditions'],
    [NonRandomEffectSchema, 'NonRandomEffect'],
    ...(NonRandomEffectSchema.options as readonly ZodType[]).map(
        (s): Entry => [s, `Effect.${effectKind(s)}`]
    ),
    [FormulaSchema, 'Formula'],
    [CastObjectSchema, 'CastValue'],
    [ScaleSchema, 'Scale'],
    [FlatSchema, 'Flat'],
    [AmountSchema, 'Amount'],
    [AbilityTargetSchema, 'AbilityTarget'],
    [DurationSchema, 'Duration'],
    [AbilityKeySchema, 'AbilityKey'],
    [LinkedToConditionSchema, 'LinkedToCondition'],
    [AnyConditionSchema, 'AnyCondition'],
    [SpellFxSchema, 'SpellFx'],
    [WeaponStatsSchema, 'WeaponStats'],
    [ArmorStatsSchema, 'ArmorStats'],
    [ItemStatsSchema, 'ItemStats'],
    [SYSTEM_HERO_SCHEMAS.choice, 'Choice'],
    [SYSTEM_HERO_SCHEMAS.featPrerequisite, 'FeatPrerequisite'],
    [RulesetPatchSchema, 'RulesetPatch'],
    [UnitStatblockSchema, 'UnitStatblock'],
    [UnitSpellcastingSchema, 'UnitSpellcasting'],
    [UnitSpellGrantSchema, 'UnitSpellGrant'],
    [AttributeEntrySchema, 'SpellAttributeEntry'],
];

// kinds a system already named keep that id; the rest get `Effect.<kind>` so Effect and SpellEffect $ref them instead of inlining
export const sharedSchemas = (): ReadonlyArray<Entry> => {
    const named: Entry[] = [
        ...CORE_SHARED_SCHEMAS,
        ...Object.values(systemContentKinds()).flatMap(
            (k) => k.sharedSchemas ?? []
        ),
    ];

    const seen = new Set(named.map(([schema]) => schema));

    return [
        ...named,
        ...(SYSTEM_EFFECT_SCHEMAS as readonly ZodType[])
            .filter((s) => !seen.has(s))
            .map((s): Entry => [s, `Effect.${effectKind(s)}`]),
    ];
};

const stripMeta = (s: object): Record<string, unknown> => {
    const { $schema: _s, $id: _i, ...rest } = s as Record<string, unknown>;

    return rest;
};

export const inputJsonSchema = (schema: ZodType) =>
    stripMeta(z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }));

const FLOOD_LIMITS: ReadonlySet<number> = new Set(Object.values(LIST_LIMITS));

/** A limit no real list or key comes near tells the reader nothing and costs size */
const withoutFloodLimit = (schema: z.core.JSONSchema.BaseSchema) => {
    if (FLOOD_LIMITS.has(schema.maxItems ?? 0)) delete schema.maxItems;

    if (typeof schema.propertyNames === 'object')
        delete schema.propertyNames.maxLength;
};

export function toJsonSchemas(
    entries: ReadonlyArray<Entry>,
    opts: { uriPrefix?: string; factor?: boolean } = {}
): Record<string, Record<string, unknown>> {
    const prefix = opts.uriPrefix ?? '#/components/schemas/';

    const registry = z.registry<{ id: string }>();

    for (const [schema, id] of [...sharedSchemas(), ...entries]) {
        if (!registry.has(schema)) registry.add(schema, { id });
    }

    const { schemas } = z.toJSONSchema(registry, {
        io: 'input',
        unrepresentable: 'any',
        uri: (id) => `${prefix}${id}`,
        override: ({ jsonSchema }) => withoutFloodLimit(jsonSchema),
    });

    const components = Object.fromEntries(
        Object.entries(schemas).map(([id, s]) => [
            id,
            id === 'AnyCondition'
                ? {
                      ...stripMeta(s),
                      description: `Standard keys: ${allConditionKeys().join(', ')}; or custom:<slug>`,
                  }
                : stripMeta(s),
        ])
    );

    return opts.factor === false
        ? components
        : factorOneOf(components, { prefix });
}
