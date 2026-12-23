import { DODGE_KEY_PREFIX } from '../actions/effects';
import {
    conditionEffectInput,
    customConditionDef,
    customConditionInput,
} from './registry';

import { CombatStatus, EffectMarker } from '@/lib/constants/battle';
import { MAX_EXHAUSTION } from '@/systems/d20/constants/exhaustion';
import { isCustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import { releaseGrapples } from '@/lib/utils/battle/conditions/grapple-links';
import {
    type ApplyConditionOptions,
    type ApplyConditionResult,
    type ConditionKey,
    dynamicTextRef,
    exhaustionLevel,
    findFlags,
    findParticipant,
    hasCondition,
    hasEffectMarker,
    removeEffects,
    syncExhaustion,
    textRef,
    updateParticipant,
    upsertLabeled,
    withActiveEffects,
} from '@/lib/utils/battle/kit';
import { durationRef } from '@/lib/utils/duration/format';
import {
    concentrationBroken,
    dropConcentration,
} from '@/systems/d20/rules/concentration/sustain';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function immune(
    ps: BattleParticipant[],
    id: string,
    key: ConditionKey
): boolean {
    return findFlags(ps, id, 'conditionImmunity').some(
        (f) =>
            f.conditions === 'all' || (f.conditions as string[]).includes(key)
    );
}

function dropConcentrationIfIncapacitated(
    ps: BattleParticipant[],
    targetId: string
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const target = findParticipant(ps, targetId);

    if (!target) return { participants: ps, messages: [] };

    if (!concentrationBroken(target)) return { participants: ps, messages: [] };

    return dropConcentration(
        ps,
        targetId,
        target.combatStats.status === CombatStatus.DEAD ||
            target.combatStats.currentHp <= 0
            ? ''
            : textRef('battleActions.condition.incapacitatedReason')
    );
}

function halveMaxHp(p: BattleParticipant, timedKey: string): BattleParticipant {
    const { maxHp, currentHp } = p.combatStats;

    const nextMax = Math.ceil(maxHp / 2);

    const idx = p.battleData.activeEffects
        .map((e) => e.abilityKey)
        .lastIndexOf(timedKey);

    const halved = withActiveEffects(p, (list) =>
        list.map((e, i) =>
            i === idx ? { ...e, exhaustionHpHalved: maxHp - nextMax } : e
        )
    );

    return {
        ...halved,
        combatStats: {
            ...p.combatStats,
            maxHp: nextMax,
            currentHp: Math.min(currentHp, nextMax),
        },
    };
}

const exhaustionEffects = (
    target: BattleParticipant,
    variant: ApplyConditionOptions['rules']['conditions']['exhaustion'],
    hadHalved: boolean,
    timedKey: string
): { next: BattleParticipant; messages: LogLine[] } => {
    const next = syncExhaustion(target);

    const level = exhaustionLevel(next);

    const name = next.basicInfo.name;

    if (level >= MAX_EXHAUSTION)
        return {
            next: {
                ...next,
                combatStats: {
                    ...next.combatStats,
                    currentHp: 0,
                    status: CombatStatus.DEAD,
                },
            },
            messages: [
                textRef('battleActions.condition.exhaustionDeath', { name }),
            ],
        };

    if (variant === '2014' && level >= 4 && !hadHalved)
        return {
            next: halveMaxHp(next, timedKey),
            messages: [
                textRef('battleActions.condition.exhaustionHalved', { name }),
            ],
        };

    return { next, messages: [] };
};

const appliedLine = (
    target: BattleParticipant,
    opts: ApplyConditionOptions,
    custom: ReturnType<typeof customConditionDef>
): LogLine =>
    textRef(
        opts.permanent
            ? 'battleActions.condition.applied'
            : 'battleActions.condition.appliedTimed',
        {
            source: opts.sourceName,
            target: target.basicInfo.name,
            condition: custom
                ? custom.name
                : dynamicTextRef(`battleActions.condition.lower.${opts.key}`),
            rounds: durationRef(opts.rounds),
        }
    );

const noopResult = (
    ps: BattleParticipant[],
    message: LogLine
): ApplyConditionResult => ({
    participants: ps,
    messages: [message],
    blocked: false,
});

export function applyCondition5e(
    ps: BattleParticipant[],
    targetId: string,
    opts: ApplyConditionOptions
): ApplyConditionResult {
    const target = findParticipant(ps, targetId);

    if (!target) return { participants: ps, messages: [], blocked: false };

    const custom = isCustomConditionKey(opts.key)
        ? customConditionDef(opts.key, opts.rules)
        : undefined;

    if (isCustomConditionKey(opts.key) && !custom)
        return noopResult(
            ps,
            textRef('battleActions.condition.undefinedCustom', {
                source: opts.sourceName,
            })
        );

    if (immune(ps, targetId, opts.key))
        return {
            ...noopResult(
                ps,
                textRef('battleActions.condition.immune', {
                    source: opts.sourceName,
                    target: target.basicInfo.name,
                })
            ),
            blocked: true,
        };

    const variant = opts.rules.conditions.exhaustion;

    const messages: LogLine[] = [appliedLine(target, opts, custom)];

    const hadHalved = target.battleData.activeEffects.some(
        (e) => e.exhaustionHpHalved
    );

    const input = custom
        ? customConditionInput(custom, { ...opts, exhaustion: variant })
        : conditionEffectInput(opts.key, { ...opts, exhaustion: variant });

    if (!input) return { participants: ps, messages: [], blocked: true };

    let next = upsertLabeled(target, input, opts.round);

    if (input.effects?.some((m) => m.type === EffectMarker.NO_REACTION))
        next = {
            ...next,
            actionFlags: { ...next.actionFlags, hasUsedReaction: true },
        };

    if (opts.key === 'exhaustion') {
        const exhausted = exhaustionEffects(
            next,
            variant,
            hadHalved,
            opts.timedKey
        );

        next = exhausted.next;

        messages.push(...exhausted.messages);
    }

    if (
        hasCondition(next, 'incapacitated') ||
        hasEffectMarker(next, EffectMarker.IMMOBILIZED)
    )
        next = removeEffects(
            next,
            (e) => !!e.abilityKey?.startsWith(DODGE_KEY_PREFIX)
        ).participant;

    const dropped = dropConcentrationIfIncapacitated(
        updateParticipant(ps, targetId, () => next),
        targetId
    );

    messages.push(...dropped.messages);

    if (!hasCondition(next, 'incapacitated'))
        return { participants: dropped.participants, messages, blocked: false };

    const released = releaseGrapples(
        dropped.participants,
        targetId,
        textRef('battleActions.grapple.reasons.incapacitated')
    );

    return {
        participants: released.participants,
        messages: [...messages, ...released.messages],
        blocked: false,
    };
}
