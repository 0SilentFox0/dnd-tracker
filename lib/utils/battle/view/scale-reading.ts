// installs the collector scaleValue reads flags and thresholds through
import '@/lib/utils/abilities/engine/core/collect-modifiers';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/reading';
import type { BattleParticipant } from '@/types/battle';

type States = BattleParticipant['battleData']['scales'];

/** The numbers the checks use (auras and timed changes included), for screens; a hidden scale has no state here */
export function shownScales(
    p: BattleParticipant,
    order: BattleParticipant[] = []
): States {
    const states = p.battleData.scales;

    if (!states) return states;

    let changed = false;

    const shown = Object.fromEntries(
        Object.entries(states).map(([id, state]) => {
            const { value } = scaleValue(p, id, order);

            if (value === state.value) return [id, state];

            changed = true;

            return [id, { ...state, value }];
        })
    );

    return changed ? shown : states;
}
