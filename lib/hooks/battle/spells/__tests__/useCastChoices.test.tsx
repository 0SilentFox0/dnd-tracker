// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useCastChoices } from '@/lib/hooks/battle/spells/useCastChoices';
import type { SpellFlowState } from '@/lib/utils/battle/flows';

vi.mock('@/lib/hooks/spells', () => ({ useSpells: () => ({ data: [] }) }));
vi.mock('@/lib/hooks/units', () => ({
    useUnits: () => ({ data: [{ id: 'u1', name: 'Bear', cr: null }] }),
}));

const labels = (system: string) => {
    const { wrapper, me } = fakeScene({ system });

    const state = {
        pick: { choice: { kind: 'unit', effect: { kind: 'transform' } } },
        targetIds: [me.basicInfo.id],
    } as unknown as SpellFlowState;

    const { result } = renderHook(() => useCastChoices(state, [me], me), {
        wrapper,
    });

    return result.current?.options.map((option) => option.label);
};

describe('useCastChoices', () => {
    it('names the challenge rating of a form only where a rating means something', () => {
        expect(labels('dnd5e')).toEqual(['CR 0 · Bear']);
        expect(labels('wfrp')).toEqual(['Bear']);
    });
});
