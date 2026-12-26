import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { ConditionSchema } from '@/lib/utils/abilities/schema/conditions';
import { NonRandomEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { SAVE_SOURCE_TAGS } from '@/lib/utils/abilities/schema/kinds';
import { freeOfAbilityOnlyKinds } from '@/lib/utils/spells/model/ability-only';
import {
    bounded,
    orFormula,
    orFormulaOrCast,
    SpellTargetFilterSchema,
} from '@/lib/utils/spells/model/fields/primitives';
import { zoneSchema } from '@/lib/utils/spells/model/zone/schema-factory';

export const TEMPLATE_SHAPES = [
    'circle',
    'cube',
    'cone',
    'line',
    'cross',
    'emanation',
] as const;

export const SpellZoneSchema = zoneSchema(orFormula(bounded('zoneRounds')));
export const CastZoneSchema = zoneSchema(bounded('zoneRounds'));

export type SpellZone = z.infer<typeof SpellZoneSchema>;
export type CastZone = z.infer<typeof CastZoneSchema>;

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
    orFormulaOrCast(bounded('maxTargets')),
    SpellZoneSchema
);

export const CastTargetingSchema = targetingSchema(
    bounded('range'),
    bounded('size'),
    bounded('maxTargets'),
    CastZoneSchema
);

export const SaveModeIfSchema = z
    .array(
        z.object({
            if: ConditionSchema,
            mode: z.enum(['advantage', 'disadvantage', 'autoFail']),
        })
    )
    .min(1)
    .max(3);

export const SpellResolutionSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('auto') }),
    z.object({
        kind: z.literal('systemTest'),
        test: z.string().min(1).max(40),
        difficulty: z.string().max(20).optional(),
        opposed: z.boolean().optional(),
        slPenaltyPer: z.number().int().min(1).max(6).optional(),
        onPass: z.enum(['none', 'half']).default('none'),
    }),
    z.object({
        kind: z.literal('save'),
        ability: z.enum(ABILITY_KEYS),
        orAbility: z.enum(ABILITY_KEYS).optional(),
        // published as `{}` (1..30) to stay inside the AI tool-schema size
        dc: z
            .custom<number>(
                (n) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 30
            )
            .optional(),
        onSuccess: z.enum(['half', 'none']),
        tags: z.array(z.enum(SAVE_SOURCE_TAGS)).max(LIST_LIMITS.parts).min(1).optional(),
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
        saveModeIf: SaveModeIfSchema.optional(),
        ignoresCover: z.literal(true).optional(),
        onSuccessEffects: z
            .array(NonRandomEffectSchema)
            .min(1)
            .max(3)
            .refine(freeOfAbilityOnlyKinds)
            .optional(),
    }),
    z.object({
        kind: z.literal('attack'),
        halfOnMiss: z.literal(true).optional(),
        ignoresCover: z.literal(true).optional(),
    }),
]);

export const SpellDiceSchema = z.number().int().min(0).max(40);

export const SpellDieSidesSchema = z.union([
    z.literal(4),
    z.literal(6),
    z.literal(8),
    z.literal(10),
    z.literal(12),
    z.literal(20),
]);
