import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { EffectMarker } from '@/lib/constants/battle';
import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';
import { DurationSchema } from '@/lib/utils/abilities/schema/common';
import {
    isBakedStat,
    NonRandomEffectSchema,
    StaticEffectSchema,
} from '@/lib/utils/abilities/schema/effects/effects';
import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import { LinkedToConditionSchema } from '@/lib/utils/abilities/schema/effects/state';
import { DICE_RE } from '@/lib/utils/abilities/schema/kinds';
import {
    SaveModeIfSchema,
    SpellDieSidesSchema,
    SpellResolutionSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/fields/targeting';
import {
    ATTACK_TARGET_ISSUE,
    attackNeedsEnemy,
} from '@/lib/utils/spells/model/fields/utility-effects';

export const MoveSummonSchema = z.object({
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
        teleportSelf: z.literal(true).optional(),
        anchorMarkId: z.string().min(1).max(40).optional(),
        perObjectFeet: z.number().int().min(5).max(60).optional(),
        upcastDice: z.number().int().min(1).max(10).optional(),
        cantripScaling: z.literal(true).optional(),
        auto: z
            .object({ on: z.enum(['attackAgainstMarked', 'damageToMarked']) })
            .optional(),
    })
    .refine(attackNeedsEnemy, ATTACK_TARGET_ISSUE);

export const GRANT_CAST_COSTS = ['action', 'bonusAction', 'reaction', 'movement'] as const;

export const GrantCastSchema = z.object({
    kind: z.literal('grantCast'),
    label: z.string().trim().min(1).max(60),
    cost: z.enum(GRANT_CAST_COSTS),
    uses: z.number().int().min(1).max(20).optional(),
    moveFeet: z.number().int().min(5).max(120).multipleOf(5).optional(),
    duration: DurationSchema,
    target: z.enum(['self', 'eventTarget']).optional(),
    cast: InlineCastSchema,
});

export const HitRiderSchema = z.object({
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
            saveModeIf: SaveModeIfSchema.optional(),
        })
        .optional(),
    onHit: z.array(NonRandomEffectSchema).min(1).max(4).optional(),
    extraVs: z
        .object({
            creatureTypes: z.array(z.string().trim().min(1).max(30)).min(1).max(8),
            dice: z.string().regex(DICE_RE),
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
        linkedToCondition: LinkedToConditionSchema.optional(),
        consumeOnUse: z.literal(true).optional(),
        onSuccess: z.literal(true).optional(),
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
