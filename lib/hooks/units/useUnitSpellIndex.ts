'use client';

import { useMemo } from 'react';

import { useSpellsByIds } from '@/lib/hooks/spells';
import type { BookSpell } from '@/types/content/spells';

export type SpellLookup = (id: string) => BookSpell | undefined;

export function useUnitSpellIndex(
    campaignId: string,
    spellIds: string[]
): SpellLookup {
    const { data } = useSpellsByIds(campaignId, spellIds);

    return useMemo(() => {
        const byId = new Map((data ?? []).map((spell) => [spell.id, spell]));

        return (id: string) => byId.get(id);
    }, [data]);
}
