'use client';

import { useMemo, useState } from 'react';

import { useSpellsByIds } from '@/lib/hooks/systems-kit';
import { spellCardModel } from '@/lib/utils/systems-kit/spells';
import { spellDescriptionBody } from '@/lib/utils/systems-kit/spells';
import type { SpellPool } from '@/systems/d20/rules/choices/options/pick-rows';
import { spellOutcome } from '@/systems/d20/rules/magic/spell-outcome';
import type { BookSpell } from '@/types/content/spells';

const describe = (spell: BookSpell) => ({
    card: spellCardModel(spell),
    outcome: spellOutcome(spell),
    text: spellDescriptionBody(spell.description ?? ''),
});

export type DescribedSpell = ReturnType<typeof describe>;

/** Spells of a choice one level at a time: only the open level loads its texts */
export function useSpellPicks(campaignId: string, pool: SpellPool) {
    const [picked, setLevel] = useState<number | null>(null);

    const levels = pool.levels.filter((level) =>
        pool.spells.some((s) => s.level === level)
    );

    const level =
        picked !== null && levels.includes(picked) ? picked : levels[0];

    const spells = pool.spells.filter((s) => s.level === level);

    const query = useSpellsByIds(
        campaignId,
        spells.map((s) => s.id)
    );

    const byId = useMemo(
        () => new Map((query.data ?? []).map((s) => [s.id, describe(s)])),
        [query.data]
    );

    return {
        levels,
        level,
        setLevel,
        spells,
        textOf: (id: string) => byId.get(id),
        isLoading: query.isLoading,
        retry: query.isError ? () => void query.refetch() : undefined,
    };
}
