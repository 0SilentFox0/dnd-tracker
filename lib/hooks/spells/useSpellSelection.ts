import { useCallback, useMemo, useState } from 'react';

import type { SpellListRef } from '@/lib/utils/spells/refs';
import {
    filterSelectedSpells,
    groupSpellsByGroup,
} from '@/lib/utils/spells/spells';

interface UseSpellSelectionProps {
    spells: SpellListRef[];
    selectedSpellIds: string[];
    onSelectionChange: (spellIds: string[]) => void;
}

export function useSpellSelection({
    spells,
    selectedSpellIds,
    onSelectionChange,
}: UseSpellSelectionProps) {
    const [open, setOpen] = useState(false);

    const groupedSpells = useMemo(() => {
        return Array.from(groupSpellsByGroup(spells).entries());
    }, [spells]);

    const selectedSpells = useMemo(() => {
        return filterSelectedSpells(spells, selectedSpellIds);
    }, [spells, selectedSpellIds]);

    const toggleSpell = useCallback(
        (spellId: string) => {
            if (selectedSpellIds.includes(spellId)) {
                onSelectionChange(
                    selectedSpellIds.filter((id) => id !== spellId)
                );
            } else {
                onSelectionChange([...selectedSpellIds, spellId]);
            }
        },
        [selectedSpellIds, onSelectionChange]
    );

    const removeSpell = useCallback(
        (spellId: string) => {
            onSelectionChange(selectedSpellIds.filter((id) => id !== spellId));
        },
        [selectedSpellIds, onSelectionChange]
    );

    return {
        open,
        setOpen,
        groupedSpells,
        selectedSpells,
        toggleSpell,
        removeSpell,
    };
}
