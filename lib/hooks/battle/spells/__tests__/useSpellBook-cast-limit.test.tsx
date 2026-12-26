// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { BookSpell } from '@/types/content/spells';

const book = (id: string, level: number) =>
    ({
        id,
        name: id,
        level,
        dice: 0,
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
    }) as unknown as BookSpell;

const library = [book('cry', 0), book('bolt', 1), book('scroll', 0)];

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: library }),
    usePrefetchSpellsByIds: () => undefined,
}));

const spellIds = (limited: boolean) => {
    const { wrapper, me } = fakeScene({ isDM: false });

    const caster = {
        ...me,
        spellcasting: {
            ...me.spellcasting,
            knownSpells: ['cry', 'bolt'],
            grants: [{ spellId: 'scroll', via: 'grant' as const, cost: 0 }],
        },
        battleData: {
            ...me.battleData,
            resolvedAbilities: limited
                ? packAbilities('races', 'orcs').map((a) =>
                      resolved(a, { id: 'orcs' })
                  )
                : [],
        },
    };

    const { result } = renderHook(() => useSpellBook(caster), { wrapper });

    act(() => result.current.actions.open());

    return result.current.view.spells.map((s) => s.id).sort();
};

describe('spell book under a own-level casting limit', () => {
    it('an orc hero sees only his own level-0 spell', () => {
        expect(spellIds(true)).toEqual(['cry']);
    });

    it('another race still sees known spells and grants', () => {
        expect(spellIds(false)).toEqual(['bolt', 'cry', 'scroll']);
    });
});
