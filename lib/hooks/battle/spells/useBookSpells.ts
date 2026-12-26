'use client';

import { type Dispatch, useMemo } from 'react';

import { useBattleSpellLibrary } from '@/lib/hooks/battle/spells/useBattleSpellLibrary';
import type { SpellFlowAction, SpellFlowState } from '@/lib/utils/battle/flows';
import {
    groupSpellsByLevel,
    levelsWithSpells,
} from '@/lib/utils/spells/group-by-level';
import type { BattleParticipant } from '@/types/battle';

/** The spells of the open book, by level, and the one the flow has picked */
export function useBookSpells(
    caster: BattleParticipant | null,
    library: Parameters<typeof useBattleSpellLibrary>[1],
    {
        flow,
        dispatch,
    }: { flow: SpellFlowState; dispatch: Dispatch<SpellFlowAction> }
) {
    const spells = useBattleSpellLibrary(caster, library);

    const byLevel = useMemo(() => groupSpellsByLevel(spells), [spells]);

    const levels = useMemo(() => levelsWithSpells(byLevel), [byLevel]);

    if (
        flow.step === 'book' &&
        !flow.levelPinned &&
        levels.length > 0 &&
        !levels.includes(flow.level)
    ) {
        dispatch({ type: 'SPELLS_LOADED', levels });
    }

    const selected = useMemo(
        () => spells.find((s) => s.id === flow.pick?.spellId) ?? null,
        [spells, flow.pick?.spellId]
    );

    return { spells, byLevel, levels, selected };
}
