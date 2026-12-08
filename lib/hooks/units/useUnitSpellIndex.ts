'use client';

import { useMemo } from 'react';

import { useSpells } from '@/lib/hooks/spells';
import type { Spell } from '@/types/spells';

export type SpellLookup = (id: string) => Spell | undefined;

export function useUnitSpellIndex(
    campaignId: string,
    enabled = true
): SpellLookup {
    const { data } = useSpells(campaignId, { enabled });

    return useMemo(() => {
        const byId = new Map((data ?? []).map(spell => [spell.id, spell]));

        return (id: string) => byId.get(id);
    }, [data]);
}
