import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';
import {
    DurationSchema,
} from '@/lib/utils/abilities/schema/common';
import { SummonScalingSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { DICE_RE } from '@/lib/utils/abilities/schema/kinds';
import { ZoneTriggerSchema } from '@/lib/utils/spells/model/zone/schema';

export const SUMMON_INLINE_SIZES = [
    'tiny',
    'small',
    'medium',
    'large',
    'huge',
] as const;

export const InlineAttackSchema = z.object({
    name: z.string().trim().min(1).max(60),
    attackBonus: z.number().int().min(-5).max(20),
    damageDice: z.string().regex(DICE_RE),
    damageType: z.string().trim().min(1).max(30),
    range: z.string().trim().min(1).max(20).optional(),
});

export const SummonInlineSchema = z.object({
    kind: z.literal('summonInline'),
    name: z.string().trim().min(1).max(60),
    size: z.enum(SUMMON_INLINE_SIZES),
    ac: z.union([z.number().int().min(1).max(30), z.literal('spellDc')]),
    hp: z.number().int().min(1).max(500).nullable(),
    count: z.union([
        z.number().int().min(1).max(4),
        z.object({
            ability: z.enum([...ABILITY_KEYS, 'spellcasting']),
            per: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        }),
    ]),
    upcastEvery: z.number().int().min(1).max(9).optional(),
    upcastCount: z.number().int().min(1).max(4).optional(),
    speed: z.number().int().min(0).max(120).multipleOf(5).optional(),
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
            onTurnEnd: ZoneTriggerSchema.optional(),
        })
        .optional(),
    duration: DurationSchema,
});
