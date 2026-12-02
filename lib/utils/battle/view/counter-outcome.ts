import { damageTaken } from './damage-taken';

import { isCounterAction } from '@/lib/utils/battle/action-types';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
import type { BattleAction } from '@/types/battle-actions';

export const COUNTER_RESULT_FALLBACK_KEY = 'battleLog.offTurn.counterResult';

export interface CounterOutcome {
    name: string;
    damage: number;
    /** Message key of the "target's reply" line, taken from the module that owns the action type */
    resultKey: string;
}

export function counterOutcome(
    log: BattleAction[],
    seen: ReadonlySet<number>
): CounterOutcome | undefined {
    const e = log.find(
        (x) => isCounterAction(x.actionType) && !seen.has(x.actionIndex)
    );

    if (!e) return undefined;

    const targetId = e.targets[0]?.participantId;

    const damage = damageTaken(e, targetId);

    const resultKey =
        moduleVocab('actionTypes').find((t) => t.id === e.actionType)?.label
            ?.result ?? COUNTER_RESULT_FALLBACK_KEY;

    return { name: e.actorName, damage, resultKey };
}
