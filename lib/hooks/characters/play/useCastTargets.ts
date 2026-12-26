'use client';

import { useState } from 'react';

import { useCharacterRoster } from '@/lib/hooks/characters/useCharacterRoster';
import {
    asksDm,
    sheetEffectOf,
    sheetTargetLimit,
    worldTravelOf,
} from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/content/spells';

/** Target picker for a sheet-effect utility spell: heroes of the campaign, the caster ticked by default. */
export function useCastTargets(
    campaignId: string,
    casterId: string,
    spell: BookSpell
) {
    const effects = { effects: spell.spellEffects ?? [] };

    const travel = worldTravelOf(effects);

    const picks = travel
        ? travel.companions > 0
        : !!sheetEffectOf(effects) &&
          !!spell.targeting &&
          spell.targeting.kind !== 'self';

    const limit = travel
        ? travel.companions + 1
        : spell.targeting
          ? sheetTargetLimit(spell.targeting)
          : 1;

    const roster = useCharacterRoster(campaignId, picks);

    const [selected, setSelected] = useState<string[]>([casterId]);

    const toggle = (id: string) =>
        setSelected((cur) => {
            if (travel && id === casterId) return cur;

            if (cur.includes(id)) return cur.length > 1 ? cur.filter((x) => x !== id) : cur;

            return limit === 1 ? [id] : cur.length < limit ? [...cur, id] : cur;
        });

    return {
        picks,
        travels: !!travel,
        asksDm: asksDm(effects),
        heroes: roster.data ?? [],
        selected,
        toggle,
        limit,
    };
}
