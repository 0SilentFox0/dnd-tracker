import { wfrpState, withWfrpState } from '../state';
import {
    isWfrpConditionKey,
    WFRP_CONDITION_REGISTRY,
    wfrpConditionEffectKey,
    type WfrpConditionKey,
    wfrpConditionMarker,
} from './catalog';
import { conditionLocked, withConditionRule } from './condition-rules';
import { conditionLevel } from './levels';

import { CombatStatus } from '@/lib/constants/battle';
import { dynamicTextRef, removeEffects, textRef } from '@/lib/utils/battle/kit';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import { isOutOfFight } from '@/systems/wfrp/rules/combat/crit/critical';
import type { BattleParticipant } from '@/types/battle';

export const labelKey = (key: WfrpConditionKey) =>
    `battleWfrp.conditions.${key}.label`;

/** `by` levels are removed one by one (the book removes one more per SL past the first) */
export function reduceWfrpCondition(
    p: BattleParticipant,
    key: WfrpConditionKey,
    by: number | 'all'
): { participant: BattleParticipant; removed: boolean } {
    if (by === 'all') return reduceOnce(p, key, 'all');

    let result = { participant: p, removed: conditionLevel(p, key) === 0 };

    for (let i = 0; i < Math.max(1, by) && !result.removed; i++)
        result = reduceOnce(result.participant, key, 1);

    return result;
}

function reduceOnce(
    p: BattleParticipant,
    key: WfrpConditionKey,
    by: 1 | 'all'
): { participant: BattleParticipant; removed: boolean } {
    const def = WFRP_CONDITION_REGISTRY[key];

    const effectKey = wfrpConditionEffectKey(key);

    const marker = wfrpConditionMarker(key);

    const own = p.battleData.activeEffects.filter(
        (e) => e.abilityKey === effectKey
    );

    let next = p;

    if (own.length) {
        const newest = own[own.length - 1];

        const value = newest.effects.find((x) => x.type === marker)?.value ?? 1;

        if (by === 'all')
            next = removeEffects(
                p,
                (e) => e.abilityKey === effectKey
            ).participant;
        else if (!def.leveled || value <= 1)
            next = removeEffects(p, (e) => e.id === newest.id).participant;
        else {
            const effects = newest.effects.map((x) =>
                x.type === marker ? { ...x, value: value - 1 } : x
            );

            next = {
                ...p,
                battleData: {
                    ...p.battleData,
                    activeEffects: p.battleData.activeEffects.map((e) =>
                        e.id === newest.id ? { ...e, effects } : e
                    ),
                },
            };
        }
    }

    const removed = conditionLevel(next, key) === 0;

    if (removed) next = withConditionRule(next, key, undefined);

    if (removed && key === 'entangled' && wfrpState(next).entangledStrength)
        next = withWfrpState(next, { entangledStrength: undefined });

    if (
        removed &&
        key === 'unconscious' &&
        next.combatStats.status === CombatStatus.UNCONSCIOUS &&
        next.combatStats.currentHp > 0 &&
        !isOutOfFight(next)
    ) {
        next = {
            ...next,
            combatStats: { ...next.combatStats, status: CombatStatus.ACTIVE },
        };
    }

    return { participant: next, removed };
}

export function reduceWfrpConditionIn(
    ps: BattleParticipant[],
    targetId: string,
    key: string,
    by: 1 | 'all'
): SystemConditionResult & { removed: boolean } {
    const target = ps.find((p) => p.basicInfo.id === targetId);

    if (!target || !isWfrpConditionKey(key) || conditionLocked(target, key))
        return { participants: ps, messages: [], removed: false };

    const { participant, removed } = reduceWfrpCondition(target, key, by);

    const messages = removed
        ? [
              textRef('battleWfrp.log.removed', {
                  target: target.basicInfo.name,
                  condition: dynamicTextRef(labelKey(key)),
              }),
          ]
        : [];

    return {
        participants: ps.map((p) => (p === target ? participant : p)),
        messages,
        removed,
    };
}
