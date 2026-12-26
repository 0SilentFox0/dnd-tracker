import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { ZONE_MAX_ROUNDS } from '@/lib/constants/spells/spells';
import { withCast } from '@/lib/utils/abilities/schema/cast-value';
import {
    DurationSchema,
    FormulaSchema,
} from '@/lib/utils/abilities/schema/common';
import { DICE_RE } from '@/lib/utils/abilities/schema/kinds';
import { InlineAttackSchema } from '@/lib/utils/spells/model/fields/summon-inline';
import { ZoneTriggerSchema } from '@/lib/utils/spells/model/zone/schema';

export const InputDiceSchema = z.object({
    kind: z.literal('inputDice'),
    label: z.string().trim().min(1).max(40),
    max: z.number().int().min(1).max(40),
});

const DamageTypeListSchema = z
    .array(z.string().trim().min(1).max(30))
    .min(1)
    .max(13);

export const MoveSelfSchema = z.object({
    kind: z.literal('moveSelf'),
    to: z.enum(['adjacentToTarget', 'aimEnd']),
});

export const TeleportSelfSchema = z.object({
    kind: z.literal('teleportSelf'),
    feet: withCast(
        z.number().int().min(5).max(1000).multipleOf(5)
    ).optional(),
    passenger: z.literal(true).optional(),
    departCondition: z.string().trim().min(1).max(40).optional(),
});

export const CreateTerrainSchema = z.object({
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
            remnant: ZoneTriggerSchema.optional(),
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
    immune: z.literal(true).optional(),
});

export const BurstSchema = z.object({
    kind: z.literal('burst'),
    radiusFeet: z.number().int().min(0).max(60),
    dice: z.string().regex(DICE_RE),
    upcastDice: z.number().int().min(1).max(10).optional(),
    centre: z.enum(['target', 'self', 'aim']).optional(),
    excludeTargets: z.literal(true).optional(),
    trigger: ZoneTriggerSchema,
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
        extraDamageType: z.string().trim().min(1).max(30).optional(),
        attackBonus: z.number().int().min(-10).max(10).optional(),
        damageBonus: z.number().int().min(-10).max(10).optional(),
        upcastEvery: z.number().int().min(1).max(9).optional(),
        magical: z.literal(true).optional(),
        consumeOnUse: z.literal(true).optional(),
    })
    .strict();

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

export const PhantomSchema = z.object({ kind: z.literal('phantom') });

export const InterruptCastSchema = z.object({ kind: z.literal('interruptCast') });
