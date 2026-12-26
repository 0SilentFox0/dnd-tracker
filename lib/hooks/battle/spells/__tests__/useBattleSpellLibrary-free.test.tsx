// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useBattleSpellLibrary } from '@/lib/hooks/battle/spells/useBattleSpellLibrary';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import type { BookSpell } from '@/types/content/spells';

const library = [
    { id: 'warcry', name: 'Warcry', level: 0 },
    { id: 'bolt', name: 'Bolt', level: 2 },
] as BookSpell[];

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: library }),
    useSpellsByIds: () => ({ data: [] }),
    usePrefetchSpellsByIds: () => undefined,
}));

describe('DM free-cast spell list', () => {
    const { wrapper, me } = fakeScene({ isDM: true });

    const limited = {
        ...me,
        battleData: {
            ...me.battleData,
            activeEffects: [
                makeEffect('passive', {
                    abilityEffects: [
                        {
                            kind: 'flag',
                            flag: 'noSpellcasting',
                            allowOwnUpToLevel: 0,
                        },
                    ] as StaticEffect[],
                }),
            ],
        },
    };

    const ids = (caster: typeof me) =>
        renderHook(
            () =>
                useBattleSpellLibrary(caster, { isOpen: true, free: true }),
            { wrapper }
        ).result.current.map((s) => s.id);

    it('hides spells a limited caster could not cast', () => {
        expect(ids(limited)).toEqual(['warcry']);
    });

    it('lists the whole library for an unrestricted caster', () => {
        expect(ids(me)).toEqual(['warcry', 'bolt']);
    });
});
