'use client';

import { useCharacter, useUpdateCharacter } from '@/lib/hooks/characters';
import { useFeats } from '@/lib/hooks/feats';
import { useSpells } from '@/lib/hooks/spells';
import { useAdvance } from '@/systems/wfrp/hooks/careers/useAdvance';
import {
    boughtSpellsOf,
    quoteSpell,
} from '@/systems/wfrp/rules/magic/spell-purchase';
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
    /** Spells learnable for XP once the free picks are used, priced in the label */
    buyOptions: SpellOption[];
}

/** Known spells of a hero grouped by the talent picks that grant them; spells outside every pick are `outside` */
export function useKnownSpells(campaignId: string, characterId: string) {
    const character = useCharacter(campaignId, characterId);

    const spells = useSpells(campaignId);

    const feats = useFeats(campaignId);

    const update = useUpdateCharacter(campaignId, characterId, {
        awaitInvalidation: true,
    });

    const advance = useAdvance(campaignId, characterId);

    if (!character.data) return undefined;

    const known = (character.data.knownSpells as string[] | null) ?? [];

    const all = spells.data ?? [];

    const byId = new Map(all.map((s) => [s.id, s]));

    const featsById = new Map((feats.data ?? []).map((f) => [f.id, f]));

    const listsOf = (id: string) => byId.get(id)?.lists ?? [];

    const { talents, ledger } = readCharacteristics(character.data);

    const picks = spellPicksOf(talents, featsById);

    const ctx = {
        picks,
        known,
        lists: Object.fromEntries(all.map((s) => [s.id, s.lists ?? []])),
    };

    const bought = boughtSpellsOf(ledger);

    const priced = (id: string, name: string): SpellOption[] => {
        const quote = quoteSpell(ctx, bought, id);

        return 'error' in quote
            ? []
            : [{ value: id, label: `${name} · ${quote.cost} XP` }];
    };

    const { chosen, outside } = allocatePicks(known, picks, listsOf, bought);

    const views: PickView[] = picks.map((p, i) => ({
        source: p.source,
        name: featsById.get(p.source)?.name ?? p.source,
        count: p.count,
        chosen: chosen[i],
        full: chosen[i].length >= p.count,
        options: all
            .filter((s) => !known.includes(s.id) && inPool(p, s.lists ?? []))
            .map((s) => ({ value: s.id, label: s.name })),
        buyOptions:
            p.xp && chosen[i].length >= p.count
                ? all
                      .filter(
                          (s) =>
                              !known.includes(s.id) && inPool(p, s.lists ?? [])
                      )
                      .flatMap((s) => priced(s.id, s.name))
                : [],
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
        buy: (id: string) =>
            id ? void advance.buy({ kind: 'spell', key: id }) : undefined,
        error: advance.error,
        isPending: update.isPending || advance.isPending,
    };
}
