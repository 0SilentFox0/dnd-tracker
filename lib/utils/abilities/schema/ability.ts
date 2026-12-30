import { z } from 'zod';

import { FormulaSchema, ScaleSchema } from './common';
import { ConditionSchema } from './conditions';
import { AbilityParamsSchema } from './params';
import { PASSIVE_LIMIT_KINDS } from './passive-limits';
import { isStaticCondition } from './static-condition';
import { type Trigger, TriggerSchema } from './triggers';

import { CLASS_COLUMN_KEY_RE } from '@/lib/constants/characters/classes';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { DC_CAP } from '@/lib/constants/system-limits';
import { type Condition } from '@/lib/utils/abilities/schema/conditions';
import { allowsOnlyAutoCheck } from '@/lib/utils/abilities/schema/effects/check-triggers';
import { effectIssues } from '@/lib/utils/abilities/schema/effects/effect-issues';
import { type AnyEffect, type Effect } from '@/lib/utils/abilities/schema/effects/effects';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { AbilityKeySchema } from '@/lib/utils/abilities/schema/flags/flag';
import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';
import {
    moduleVocab,
    type ModuleVocabId,
} from '@/lib/utils/rules/systems/vocab';

const LIMIT_FLAGS = moduleVocab('abilityLimitFlags');

const limitFlagSchemas = Object.fromEntries(
    LIMIT_FLAGS.map((f) => [f.id, z.literal(true).optional()])
) as Record<
    ModuleVocabId<'abilityLimitFlags'>,
    z.ZodOptional<z.ZodLiteral<true>>
>;

const isLimitFlagSet = (limits: object | undefined) =>
    LIMIT_FLAGS.some(
        (f) => (limits as Record<string, unknown> | undefined)?.[f.id]
    );

export const LimitsSchema = z.object({
    perBattle: z.number().int().min(1).optional(),
    perRound: z.number().int().min(1).optional(),
    perTurn: z.number().int().min(1).optional(),
    /** `perTurn` comes back at the owner's turn, not after every turn */
    untilOwnTurn: z.literal(true).optional(),
    perRest: z
        .object({
            rest: z.enum(['short', 'long']),
            uses: z.union([
                z.number().int().min(1),
                FormulaSchema,
                ScaleSchema,
            ]),
            shortRegain: z
                .union([z.number().int().min(1), FormulaSchema])
                .optional(),
        })
        .optional(),
    cooldownRounds: z.number().int().min(1).optional(),
    chance: z.number().min(1).max(100).optional(),
    ...limitFlagSchemas,
    legendaryCost: z.number().int().min(1).max(3).optional(),
    pool: z
        .object({
            key: z.string().regex(CLASS_COLUMN_KEY_RE).max(40),
            cost: z.number().int().min(1).max(20),
        })
        .optional(),
});

function effectListIssues(
    a: {
        trigger: Trigger;
        condition?: Condition;
        rolls?: 'player' | 'auto';
        effects: Effect[];
    },
    ctx: z.RefinementCtx
): void {
    if (
        a.rolls !== 'auto' &&
        allowsOnlyAutoCheck(a.trigger) &&
        a.effects.some((e) => (e as AnyEffect).kind === 'check')
    ) {
        ctx.addIssue({
            code: 'custom',
            path: ['rolls'],
            message: 'abilities.validation.checkAutoOnly',
        });
    }

    const conditional =
        a.condition !== undefined && !isStaticCondition(a.condition);

    a.effects.forEach((effect, i) => {
        for (const issue of effectIssues(effect, a.trigger, conditional)) {
            ctx.addIssue({ code: 'custom', path: ['effects', i], ...issue });
        }
    });
}

export const AbilitySchema = z
    .object({
        id: z.string().min(1),
        name: z.string().min(1),
        icon: z.preprocess(
            (v) => (v === '' ? null : v),
            z
                .string()
                .max(2000)
                .refine(
                    (v) => !v.startsWith('data:'),
                    'abilities.validation.iconLink'
                )
                .nullable()
                .optional()
        ),
        description: z.string().optional(),
        trigger: TriggerSchema,
        condition: ConditionSchema.optional(),
        limits: LimitsSchema.optional(),
        /** Explicit price in actions; wins over the campaign rule */
        actionAmount: z.number().int().min(1).max(9).optional(),
        perform: z
            .discriminatedUnion('kind', [
                z
                    .object({
                        kind: z.literal('attack'),
                        attack: z.string().min(1),
                    })
                    .strict(),
                z
                    .object({
                        kind: z.literal('spell'),
                        spellId: z.string().min(1),
                    })
                    .strict(),
            ])
            .optional(),
        effects: z.array(EffectSchema).max(LIST_LIMITS.parts).min(1),
        /** Who rolls the checks of the ability: a person (default) or the server at once */
        rolls: z.enum(['player', 'auto']).optional(),
        stackable: z.boolean().optional(),
        maxStacks: z.number().int().min(1).optional(),
        maxTargets: z.number().int().min(1).optional(),
        targetSide: z.enum(['enemy', 'ally', 'any', 'allyOrSelf']).optional(),
        params: AbilityParamsSchema.optional(),
        save: z
            .object({
                ability: AbilityKeySchema,
                dc: z.number().int().min(1).max(DC_CAP),
            })
            .strict()
            .optional(),
        aim: z
            .object({
                kind: z.enum(['cell', 'direction']),
                range: z.number().int().min(5),
            })
            .optional(),
    })
    .superRefine((a, ctx) => {
        if (
            a.trigger.event === 'passive' &&
            JSON.stringify(a.condition ?? null).includes('"inLight"')
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['condition'],
                message: 'abilities.validation.passiveInLight',
            });
        }

        if (a.trigger.event === 'rest' && a.limits) {
            ctx.addIssue({
                code: 'custom',
                path: ['limits'],
                message: 'abilities.validation.restLimits',
            });
        }

        if (a.trigger.event === 'passive' && a.limits) {
            const limitable = a.effects.filter((e) =>
                PASSIVE_LIMIT_KINDS.has(e.kind)
            ).length;

            if (limitable < a.effects.length) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['limits'],
                    message:
                        limitable > 0
                            ? 'abilities.validation.passiveLimitsKinds'
                            : 'abilities.validation.passiveNoLimits',
                });
            }
        }

        if (a.maxStacks !== undefined && !a.stackable) {
            ctx.addIssue({
                code: 'custom',
                path: ['maxStacks'],
                message: 'abilities.validation.maxStacksNeedsStackable',
            });
        }

        if (
            a.maxTargets !== undefined &&
            a.trigger.event !== 'bonusAction' &&
            a.trigger.event !== 'action' &&
            a.trigger.event !== 'rest'
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['maxTargets'],
                message: 'abilities.validation.maxTargetsTrigger',
            });
        }

        if (
            a.targetSide !== undefined &&
            a.trigger.event !== 'bonusAction' &&
            a.trigger.event !== 'action'
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['targetSide'],
                message: 'abilities.validation.maxTargetsTrigger',
            });
        }

        if (
            a.limits?.legendaryCost !== undefined &&
            (a.trigger.event !== 'action' || a.aim)
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['limits', 'legendaryCost'],
                message: 'abilities.validation.legendaryAction',
            });
        }

        for (const flag of LIMIT_FLAGS) {
            const limits = a.limits as Record<string, unknown> | undefined;

            if (
                limits?.[flag.id] &&
                ((flag.needsActionTrigger && a.trigger.event !== 'action') ||
                    flag.clears?.some((k) => limits[k] !== undefined) ||
                    a.aim)
            ) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['limits', flag.id],
                    message: `abilities.validation.${flag.id}Action`,
                });
            }
        }

        if (
            a.perform &&
            ((!a.limits?.legendaryCost && !isLimitFlagSet(a.limits)) ||
                a.effects.some((e) => e.kind !== 'note'))
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['perform'],
                message: 'abilities.validation.perform',
            });
        }

        if (
            a.params?.sneakAttack &&
            (a.trigger.event !== 'hit' ||
                !a.effects.some((e) => e.kind === 'dealDamage'))
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['params', 'sneakAttack'],
                message: 'abilities.validation.sneakAttack',
            });
        }

        if (a.params?.cunningStrike && a.trigger.event !== 'passive') {
            ctx.addIssue({
                code: 'custom',
                path: ['params', 'cunningStrike'],
                message: 'abilities.validation.cunningStrike',
            });
        }

        if (a.save && a.trigger.event === 'passive') {
            ctx.addIssue({
                code: 'custom',
                path: ['save'],
                message: 'abilities.validation.savePassive',
            });
        }

        if (
            a.aim &&
            a.trigger.event !== 'bonusAction' &&
            a.trigger.event !== 'action'
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['aim'],
                message: 'abilities.validation.aimTrigger',
            });
        }

        effectListIssues(a, ctx);
    })
    .describe(
        'Ability: trigger (when), condition (if), effects (what), limits. Passives allow only static effects without duration.'
    );

export const AbilitiesSchema = z.array(AbilitySchema).max(LIST_LIMITS.parts);

export type Ability = z.infer<typeof AbilitySchema>;

export type Limits = z.infer<typeof LimitsSchema>;

export function parseAbilities(raw: unknown): Ability[] | null {
    if (raw === null || raw === undefined) return null;

    const parsed = AbilitiesSchema.safeParse(upgradeLegacyScales(raw));

    return parsed.success ? parsed.data : null;
}
