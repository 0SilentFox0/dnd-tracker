'use client';

import { useMemo } from 'react';

import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useUnseenPlace } from '@/lib/hooks/battle/scene/useUnseenPlace';
import {
    type SpellFlowState,
    spellTargetCandidates,
    spellTargetInRange,
} from '@/lib/utils/battle/flows';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import type { BattleParticipant } from '@/types/battle';

/** The candidates of the picked spell and which of them the caster may take */
export function useSpellTargetReach(
    caster: BattleParticipant | null,
    pick: SpellFlowState['pick']
) {
    const { battle } = useBattleSceneData();

    const { initiativeOrder: order, map = null, rules } = battle;

    const { visible } = useModeView();

    const unseenPlace = useUnseenPlace(caster);

    const side =
        pick?.targetMode === 'template' ? undefined : pick?.targetSide;

    const targets = useMemo(
        () => spellTargetCandidates(order, caster, side, map).filter(visible),
        [order, caster, side, map, visible]
    );

    const filteredOut = (t: BattleParticipant) =>
        !matchesTargetFilter(
            t,
            pick?.filter,
            { spellLevel: pick?.level ?? 0, castLevel: pick?.castLevel },
            rules,
            { caster: caster ?? undefined, map }
        );

    const inRange = (t: BattleParticipant) =>
        spellTargetInRange(map, caster, t, pick?.range, rules, order) &&
        !filteredOut(t) &&
        !unseenPlace(t);

    return { targets, filteredOut, unseenPlace, inRange };
}
