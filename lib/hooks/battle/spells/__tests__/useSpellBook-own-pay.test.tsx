// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { d6OwnPay, d6poolWith } from '@/lib/__tests__/fixtures/d6pool/extended';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { castBlocked } from '@/lib/hooks/battle/spells/spellBookView';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import type { BookSpell } from '@/types/content/spells';

const spell = vi.hoisted(() => ({
    id: 'edge-bolt',
    name: 'Edge bolt',
    level: 1,
    cost: 'action',
    dice: 0,
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
}));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => d6poolWith({ magic: { ownPay: d6OwnPay } }),
}));

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: [spell] }),
    usePrefetchSpellsByIds: () => undefined,
}));

const edgeBolt = spell as unknown as BookSpell;

function book(edge: number, slots: Record<string, number>) {
    const { wrapper, me } = fakeScene({ knownSpells: ['edge-bolt'] });

    const caster = {
        ...me,
        spellcasting: {
            ...me.spellcasting,
            spellSlots: Object.fromEntries(
                Object.entries(slots).map(([k, current]) => [
                    k,
                    { max: 2, current },
                ])
            ),
        },
        battleData: {
            ...me.battleData,
            pools: {
                edge: { label: 'edge', max: edge, rest: 'long' as const },
            },
        },
    };

    const { result } = renderHook(() => useSpellBook(caster), { wrapper });

    act(() => {
        result.current.actions.open();
        result.current.actions.pick(edgeBolt);
    });

    return result.current.view;
}

describe('spell book, a spell the base pays for itself', () => {
    it.each<[string, Record<string, number>]>([
        ['no slots at all', {}],
        ['spent slots of its level', { '1': 0 }],
    ])('is live for a hero with %s', (_, slots) => {
        expect(castBlocked(book(2, slots), edgeBolt)).toBe(false);
    });

    it('is blocked on an empty own pool, whatever the slots', () => {
        expect(castBlocked(book(0, { '1': 2 }), edgeBolt)).toBe(true);
    });
});
