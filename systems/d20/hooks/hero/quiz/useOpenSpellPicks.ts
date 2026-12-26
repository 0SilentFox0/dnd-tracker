'use client';

import { useMemo } from 'react';

import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { pendingSpellCount } from '@/systems/d20/rules/choices/pending';
import { formChoicesState } from '@/systems/d20/rules/choices/state';
import { visitPicks } from '@/systems/d20/rules/choices/walk';
import type { CharacterFormData } from '@/types/characters';

/** Spell picks (cantrips, prepared spells) still open in a character form; 0 while the references load. */
export function useOpenSpellPicks(
    refs: ChoiceRefsView,
    data: CharacterFormData,
    classMode: boolean
): number {
    return useMemo(() => {
        if (!refs.ready || !classMode) return 0;

        const visits = visitPicks(formChoicesState(data), refs, {
            level: data.basicInfo.level,
            classMode,
        });

        return pendingSpellCount(visits, refs);
    }, [refs, data, classMode]);
}
