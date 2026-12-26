import { z } from 'zod';

import { target, timed } from './base';
import { LinkedToConditionSchema } from './state';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { DurationSchema } from '@/lib/utils/abilities/schema/common';
import { AbilityKeySchema } from '@/lib/utils/abilities/schema/flags/flag';
import {
    FORCED_ACTIONS,
    MANEUVERS,
    MOVEMENT_MODES,
    RESTRICTED_ACTION_KINDS,
} from '@/lib/utils/abilities/schema/kinds';

export const GrantActionSchema = z
    .object({
        kind: z.literal('grantAction'),
        extraActions: z.number().int().min(1).optional(),
        only: z
            .array(z.enum(RESTRICTED_ACTION_KINDS))
            .max(LIST_LIMITS.parts)
            .min(1)
            .optional(),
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

export const BerserkSchema = z.object({
    kind: z.literal('berserk'),
    damageBonusPercent: z.number().min(0).max(300),
    duration: DurationSchema,
    affectsHeroes: z.boolean().optional(),
    ...target,
});

export const CharmSchema = z.object({
    kind: z.literal('charm'),
    duration: DurationSchema,
    affectsHeroes: z.boolean().optional(),
    linkedToCondition: LinkedToConditionSchema.optional(),
    ...target,
});

export const ForcedActionSchema = z.object({
    kind: z.literal('forcedAction'),
    action: z.enum(FORCED_ACTIONS),
    /** The reaction is lost too */
    spendReaction: z.literal(true).optional(),
    ...target,
});

export const BreakConcentrationSchema = z.object({
    kind: z.literal('breakConcentration'),
    save: z.object({ ability: AbilityKeySchema }).optional(),
    ...target,
});

export const GuardSchema = z.object({
    kind: z.literal('guard'),
    percent: z.number().int().min(1).max(100),
    duration: DurationSchema,
    ...target,
});

export const HelpSchema = z.object({ kind: z.literal('help'), ...target });

export type Maneuver = (typeof MANEUVERS)[number];

export const ManeuverSchema = z.object({
    kind: z.literal('maneuver'),
    maneuver: z.enum(MANEUVERS),
    percentOfAttack: z.number().int().min(1).max(500),
});

export const MovementModeSchema = z.object({
    kind: z.literal('movementMode'),
    mode: z.enum(MOVEMENT_MODES),
    feet: z.number().int().min(5).max(300).multipleOf(5).optional(),
    ...timed,
});
