'use client';

import { useCallback, useMemo } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/useBattleScene';
import {
    usePrefetchSpellsByIds,
    useSpells,
    useSpellsByIds,
} from '@/lib/hooks/spells';
import { inlineSpellTiles } from '@/lib/utils/battle/flows';
import { isGrantLive } from '@/lib/utils/battle/spell/inline-grant';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BookSpell } from '@/types/spells';

const NO_SPELLS: string[] = [];

export function useBattleSpellIds(): string[] {
    const { battle, viewer, roster } = useBattleSceneData();

    const source = viewer.isDM ? battle.initiativeOrder : roster.myParticipants;

    const key = useMemo(
        () =>
            [
                ...new Set(
                    source.flatMap((p) => [
                        ...p.spellcasting.knownSpells,
                        ...(p.spellcasting.grants ?? []).map((g) => g.spellId),
                        ...p.battleData.resolvedAbilities.flatMap((a) =>
                            a.perform?.kind === 'spell'
                                ? [a.perform.spellId]
                                : []
                        ),
                    ])
                ),
            ]
                .sort()
                .join(','),
        [source]
    );

    return useMemo(() => (key ? key.split(',') : NO_SPELLS), [key]);
}

const knownBy = (
    spells: BookSpell[] | undefined,
    who: BattleParticipant | null,
    live: (g: SpellGrant) => boolean
) => {
    const ids = new Set([
        ...(who?.spellcasting.knownSpells ?? []),
        ...(who?.spellcasting.grants ?? [])
            .filter((g) => !g.inline)
            .map((g) => g.spellId),
    ]);

    return [
        ...(spells ?? []).filter((s) => ids.has(s.id)),
        ...inlineSpellTiles(who, spells ?? [], live),
    ];
};

function useGrantLiveness(): (g: SpellGrant) => boolean {
    const { battle } = useBattleSceneData();

    return useCallback(
        (g) =>
            isGrantLive(
                g,
                battle.currentRound,
                battle.initiativeOrder,
                battle.rules
            ),
        [battle.currentRound, battle.initiativeOrder, battle.rules]
    );
}

export function useSpellBookPrefetch() {
    const { campaignId } = useBattleSceneData();

    usePrefetchSpellsByIds(campaignId, useBattleSpellIds());
}

const BONUS_NONE: BookSpell[] = [];

export function useSpellsWithCost(
    hero: BattleParticipant,
    cost: 'bonusAction' | 'reaction'
): BookSpell[] {
    const { campaignId } = useBattleSceneData();

    const known = useSpellsByIds(campaignId, useBattleSpellIds());

    const live = useGrantLiveness();

    return useMemo(() => {
        const bonus = knownBy(known.data, hero, live).filter(
            (s) => s.cost === cost
        );

        return bonus.length ? bonus : BONUS_NONE;
    }, [known.data, hero, cost, live]);
}

export const useBonusSpells = (hero: BattleParticipant) =>
    useSpellsWithCost(hero, 'bonusAction');

export const useReactionSpells = (hero: BattleParticipant) =>
    useSpellsWithCost(hero, 'reaction');

export function useBattleSpellLibrary(
    caster: BattleParticipant | null,
    options: {
        isOpen: boolean;
        free: boolean;
        specialSpellId?: string;
        reactionsOnly?: boolean;
    }
): BookSpell[] {
    const { campaignId } = useBattleSceneData();

    const { isOpen, free, specialSpellId, reactionsOnly } = options;

    const library = useSpells(campaignId, { enabled: isOpen && free });

    const known = useSpellsByIds(campaignId, useBattleSpellIds(), {
        enabled: isOpen && !free,
    });

    const live = useGrantLiveness();

    const libraryData = library.data;

    const knownData = known.data;

    return useMemo(() => {
        const availableSpells = free
            ? ((libraryData ?? []) as BookSpell[])
            : specialSpellId
              ? (knownData ?? []).filter((s) => s.id === specialSpellId)
              : knownBy(knownData, caster, live);

        return reactionsOnly
            ? availableSpells.filter((s) => s.cost === 'reaction')
            : availableSpells;
    }, [
        free,
        libraryData,
        knownData,
        specialSpellId,
        caster,
        reactionsOnly,
        live,
    ]);
}
