import { wfrpExt } from '../extensions';
import { applyWfrpCondition } from './apply';
import type { WfrpConditionKey } from './catalog';
import { conditionLevel } from './levels';

import { findParticipant } from '@/lib/utils/battle/kit';
import type {
    SystemConditionApply,
    SystemConditionResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

/** Applies a Condition and lets the groups answer when its level went up */
export function applyWfrpConditionGained(
    ps: BattleParticipant[],
    id: string,
    input: SystemConditionApply
): SystemConditionResult {
    const before = findParticipant(ps, id);

    const out = applyWfrpCondition(ps, id, input);

    const key = input.key as WfrpConditionKey;

    const after = findParticipant(out.participants, id);

    const { rules, rng, round } = input;

    if (
        !before ||
        !after ||
        !rules ||
        !rng ||
        conditionLevel(after, key) <= conditionLevel(before, key)
    )
        return out;

    return (wfrpExt(rules).combat?.conditionGained ?? []).reduce(
        (acc, hook) => {
            const next = hook(acc.participants, id, { rules, rng, round });

            return {
                participants: next.participants,
                messages: [...acc.messages, ...next.messages],
            };
        },
        out
    );
}
