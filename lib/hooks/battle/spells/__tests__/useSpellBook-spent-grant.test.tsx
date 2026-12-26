// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import type { BookSpell } from '@/types/content/spells';

const spell = {
    id: 'bless',
    name: 'Bless',
    level: 1,
    dice: 0,
    cost: 'action',
    executionMode: 'native',
    targeting: { kind: 'ally', range: 30 },
    resolution: { kind: 'auto' },
    spellEffects: [],
} as unknown as BookSpell;

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: [spell] }),
    usePrefetchSpellsByIds: () => undefined,
}));

const POOL = 'pool:spell:bless';

function open({ used, slots }: { used: number; slots: number }) {
    const { wrapper, me } = fakeScene({ isDM: true, system: 'dnd5e' });

    const caster = {
        ...me,
        basicInfo: { ...me.basicInfo, sourceType: 'character' as const },
        abilities: { ...me.abilities, damageModel: '5e' as const },
        spellcasting: {
            ...me.spellcasting,
            knownSpells: ['bless'],
            slotSpells: ['bless'],
            spellSlots: { '1': { max: 2, current: slots } },
            grants: [
                {
                    spellId: 'bless',
                    key: 'initiate',
                    pool: POOL,
                    cost: 1,
                    castLevel: 1,
                },
            ],
        },
        battleData: {
            ...me.battleData,
            pools: { [POOL]: { label: 'Bless', max: 1, rest: 'long' as const } },
            abilityUsage: { [POOL]: { battle: used, round: 0, turn: 0 } },
        },
    };

    const { result } = renderHook(() => useSpellBook(caster as never), {
        wrapper,
    });

    act(() => result.current.actions.open());
    act(() => result.current.actions.pick(spell));

    return {
        source: result.current.view.sourceValue,
        blocked: result.current.view.costUsed(spell),
    };
}

describe('the source a picked spell starts with', () => {
    it.each([
        ['the grant while it has uses', { used: 0, slots: 1 }, 'grant:initiate', false],
        ['a free slot once the grant is spent', { used: 1, slots: 1 }, 'slot:1', false],
        ['nothing to pay with: the spent grant, blocked', { used: 1, slots: 0 }, 'grant:initiate', true],
    ])('%s', (_name, state, source, blocked) => {
        expect(open(state)).toEqual({ source, blocked });
    });
});
