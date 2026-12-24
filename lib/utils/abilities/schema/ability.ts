import { z } from 'zod';

import { FormulaSchema, ScaleSchema } from './common';
import { ConditionSchema } from './conditions';
import {
    type Effect,
    EffectSchema,
    isBakedStat,
    isStaticEffect,
    TIMED_STATS,
} from './effects';
import { AbilityKeySchema } from './effects-flag';
import { isAreaTarget, PASSIVE_TARGETS, statFlag } from './kinds';
import { nestedEffects } from './nested-effects';
import { AbilityParamsSchema } from './params';
import { PASSIVE_LIMIT_KINDS } from './passive-limits';
import { isStaticCondition } from './static-condition';
import { isActionScopedTrigger, type Trigger, TriggerSchema } from './triggers';

import type { ErrorParams } from '@/lib/constants/api-errors';
import { CLASS_COLUMN_KEY_RE } from '@/lib/constants/classes';
import {
    isPassiveOnlySystemEffectKind,
    isSystemEffectKind,
} from '@/lib/utils/abilities/registry/effects/system-rows';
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
    LIMIT_FLAGS.some((f) => (limits as Record<string, unknown> | undefined)?.[f.id]);

export const LimitsSchema = z.object({
    perBattle: z.number().int().min(1).optional(),
    perRound: z.number().int().min(1).optional(),
    perTurn: z.number().int().min(1).optional(),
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

type EffectIssue = { message: string; params?: ErrorParams };

function passiveEffectIssues(
    effect: Effect,
    hasCondition: boolean
): EffectIssue[] {
    const issues: EffectIssue[] = [];

        if (
            effect.kind !== 'note' &&
            effect.kind !== 'restoreSpellSlotLevels' &&
            effect.kind !== 'movementMode' &&
            effect.kind !== 'emitLight' &&
            !isSystemEffectKind(effect.kind) &&
            !isStaticEffect(effect)
        ) {
            issues.push({ message: 'abilities.validation.passiveEffectKinds' });
        }

        if ('duration' in effect && effect.duration)
            issues.push({ message: 'abilities.validation.passiveNoDuration' });

        if (
            'target' in effect &&
            effect.target &&
            !PASSIVE_TARGETS.has(effect.target)
        ) {
            issues.push({ message: 'abilities.validation.passiveTarget' });
        }

        if (
            effect.kind === 'modifyStat' &&
            isBakedStat(effect.stat) &&
            !statFlag(effect.stat, 'areaOk') &&
            isAreaTarget(effect.target)
        ) {
            issues.push({
                message: 'abilities.validation.bakedStatArea',
                params: { stat: effect.stat },
            });
        }

        if (
            effect.kind === 'modifyStat' &&
            isBakedStat(effect.stat) &&
            hasCondition
        ) {
            issues.push({
                message: 'abilities.validation.bakedStatCondition',
                params: { stat: effect.stat },
            });
        }

    return issues;
}

function triggeredEffectIssues(
    effect: Effect,
    trigger: Trigger,
    hasCondition: boolean
): EffectIssue[] {
    const issues: EffectIssue[] = [];

    if (isPassiveOnlySystemEffectKind(effect.kind))
        issues.push({ message: 'abilities.validation.passiveEffectKinds' });

    if ('target' in effect && isAreaTarget(effect.target)) {
        issues.push({ message: 'abilities.validation.areaOnlyPassive' });
    }

    if (
        effect.kind === 'modifyStat' &&
        !(TIMED_STATS as readonly string[]).includes(effect.stat)
    ) {
        issues.push({
            message: 'abilities.validation.statPassiveOnly',
            params: { stat: effect.stat },
        });
    }

    if (effect.kind === 'forcedAction' && trigger.event !== 'turnStart')
        issues.push({ message: 'abilities.validation.forcedActionTurnStart' });

    if (
        effect.kind === 'maneuver' &&
        trigger.event !== 'bonusAction' &&
        trigger.event !== 'action'
    ) {
        issues.push({ message: 'abilities.validation.maneuverTrigger' });
    }

    if (
        effect.kind === 'summon' &&
        trigger.event !== 'bonusAction' &&
        trigger.event !== 'action' &&
        trigger.event !== 'kill'
    ) {
        issues.push({ message: 'abilities.validation.summonTrigger' });
    }

    if (
        effect.kind === 'modifyStat' &&
        statFlag(effect.stat, 'needsDuration') &&
        !effect.duration
    ) {
        issues.push({ message: `abilities.validation.${effect.stat}NeedsDuration` });
    }

    if (
        isStaticEffect(effect) &&
        !effect.duration &&
        !isActionScopedTrigger(trigger)
    ) {
        issues.push({ message: 'abilities.validation.durationRequired' });
    }

    for (const option of nestedEffects(effect) ?? [])
        issues.push(...effectIssues(option, trigger, hasCondition));

    return issues;
}

function effectIssues(
    effect: Effect,
    trigger: Trigger,
    hasCondition: boolean
): EffectIssue[] {
    return [
        ...(trigger.event === 'rest' ? restEffectIssues(effect) : []),
        ...(trigger.event === 'passive'
            ? passiveEffectIssues(effect, hasCondition)
            : triggeredEffectIssues(effect, trigger, hasCondition)),
    ];
}

const REST_EFFECT_KINDS = ['tempHp', 'heal', 'restoreSpellSlot'];

const REST_TARGETS = [undefined, 'self', 'allAllies'];

function restEffectIssues(effect: Effect): EffectIssue[] {
    const target = 'target' in effect ? effect.target : undefined;

    return !REST_EFFECT_KINDS.includes(effect.kind) ||
        !REST_TARGETS.includes(target) ||
        (effect.kind === 'restoreSpellSlot' && effect.level)
        ? [{ message: 'abilities.validation.restEffects' }]
        : [];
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
        effects: z.array(EffectSchema).min(1),
        stackable: z.boolean().optional(),
        maxStacks: z.number().int().min(1).optional(),
        maxTargets: z.number().int().min(1).optional(),
        targetSide: z.enum(['enemy', 'ally', 'any', 'allyOrSelf']).optional(),
        params: AbilityParamsSchema.optional(),
        save: z
            .object({
                ability: AbilityKeySchema,
                dc: z.number().int().min(1).max(30),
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

        a.effects.forEach((effect, i) => {
            for (const issue of effectIssues(
                effect,
                a.trigger,
                a.condition !== undefined && !isStaticCondition(a.condition)
            )) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['effects', i],
                    ...issue,
                });
            }
        });
    })
    .describe(
        'Ability: trigger (when), condition (if), effects (what), limits. Passives allow only static effects without duration.'
    );

export const AbilitiesSchema = z.array(AbilitySchema);

export type Ability = z.infer<typeof AbilitySchema>;

export type Limits = z.infer<typeof LimitsSchema>;

export function parseAbilities(raw: unknown): Ability[] | null {
    if (raw === null || raw === undefined) return null;

    const parsed = AbilitiesSchema.safeParse(raw);

    return parsed.success ? parsed.data : null;
}
