import { allowsCheck } from './check-triggers';
import {
    type AnyEffect,
    type Effect,
    isBakedStat,
    isStaticEffect,
    TIMED_STATS,
} from './effects';
import { nestedEffects } from './nested-effects';
import { allowsStrikeBack } from './strike-back-triggers';

import type { ErrorParams } from '@/lib/constants/api-errors';
import {
    isAreaTarget,
    PASSIVE_TARGETS,
    statFlag,
} from '@/lib/utils/abilities/schema/kinds';
import { PASSIVE_ONLY_SYSTEM_KINDS } from '@/lib/utils/abilities/schema/passive-limits';
import { SYSTEM_EFFECT_SCHEMAS } from '@/lib/utils/abilities/schema/system-effects';
import {
    isActionScopedTrigger,
    type Trigger,
} from '@/lib/utils/abilities/schema/triggers';

type EffectIssue = { message: string; params?: ErrorParams };

// read from the schemas, not the registry: rules parsing must not need an installed system
const SYSTEM_KINDS: ReadonlySet<string> = new Set(
    SYSTEM_EFFECT_SCHEMAS.map((s) => s.shape.kind.value)
);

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
        !SYSTEM_KINDS.has(effect.kind) &&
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

    if (PASSIVE_ONLY_SYSTEM_KINDS.has(effect.kind))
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

    if ((effect as AnyEffect).kind === 'strikeBack' && !allowsStrikeBack(trigger))
        issues.push({ message: 'abilities.validation.strikeBackTrigger' });

    if (
        (effect as AnyEffect).kind === 'freeStrike' &&
        trigger.event !== 'opportunity'
    )
        issues.push({ message: 'abilities.validation.freeStrikeTrigger' });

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
        issues.push({
            message: `abilities.validation.${effect.stat}NeedsDuration`,
        });
    }

    if (
        isStaticEffect(effect) &&
        !effect.duration &&
        !isActionScopedTrigger(trigger)
    ) {
        issues.push({ message: 'abilities.validation.durationRequired' });
    }

    if (
        (effect as AnyEffect).kind === 'check' &&
        nestedEffects(effect)?.some((e) => e.kind === 'summon')
    )
        issues.push({ message: 'abilities.validation.checkSummon' });

    for (const option of nestedEffects(effect) ?? [])
        issues.push(...effectIssues(option, trigger, hasCondition));

    return issues;
}

export function effectIssues(
    effect: Effect,
    trigger: Trigger,
    hasCondition: boolean
): EffectIssue[] {
    return [
        ...((effect as AnyEffect).kind === 'check' && !allowsCheck(trigger)
            ? [{ message: 'abilities.validation.checkTrigger' }]
            : []),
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
