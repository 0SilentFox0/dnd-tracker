'use client';

import { useCharacter, useUpdateCharacter } from '@/lib/hooks/characters';
import { useFeats } from '@/lib/hooks/feats';
import { useSpells } from '@/lib/hooks/spells';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import {
    allocatePicks,
    inPool,
    spellPicksOf,
} from '@/systems/wfrp/rules/magic/spell-picks';

export interface SpellOption {
    value: string;
    label: string;
}

export interface PickView {
    source: string;
    name: string;
    count: number;
    chosen: string[];
    full: boolean;
    options: SpellOption[];
}

/** Known spells of a hero grouped by the talent picks that grant them; spells outside every pick are `outside` */
export function useKnownSpells(campaignId: string, characterId: string) {
    const character = useCharacter(campaignId, characterId);

    const spells = useSpells(campaignId);

    const feats = useFeats(campaignId);

    const update = useUpdateCharacter(campaignId, characterId, {
        awaitInvalidation: true,
    });

    if (!character.data) return undefined;

    const known = (character.data.knownSpells as string[] | null) ?? [];

    const all = spells.data ?? [];

    const byId = new Map(all.map((s) => [s.id, s]));

    const featsById = new Map((feats.data ?? []).map((f) => [f.id, f]));

    const listsOf = (id: string) => byId.get(id)?.lists ?? [];

    const { talents } = readCharacteristics(character.data);

    const picks = spellPicksOf(talents, featsById);

    const { chosen, outside } = allocatePicks(known, picks, listsOf);

    const views: PickView[] = picks.map((p, i) => ({
        source: p.source,
        name: featsById.get(p.source)?.name ?? p.source,
        count: p.count,
        chosen: chosen[i],
        full: chosen[i].length >= p.count,
        options: all
            .filter((s) => !known.includes(s.id) && inPool(p, s.lists ?? []))
            .map((s) => ({ value: s.id, label: s.name })),
    }));

    const save = (next: string[]) =>
        void update.mutateAsync({ knownSpells: next }).catch(() => undefined);

    return {
        known,
        nameOf: (id: string) => byId.get(id)?.name ?? id,
        picks: views,
        outside,
        dmOptions: all
            .filter((s) => s.casting?.magic && !known.includes(s.id))
            .map((s) => ({ value: s.id, label: s.name })),
        add: (id: string) => id && save([...known, id]),
        remove: (id: string) => save(known.filter((k) => k !== id)),
        isPending: update.isPending,
    };
}
