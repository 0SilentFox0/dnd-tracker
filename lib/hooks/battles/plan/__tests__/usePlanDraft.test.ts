// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { usePlanDraft } from '../usePlanDraft';

describe('usePlanDraft', () => {
    it('adds a trigger with defaults', () => {
        const { result } = renderHook(() => usePlanDraft([]));

        act(() => result.current.set.add('roundStart'));

        const [t] = result.current.triggers;

        expect(t).toMatchObject({
            mode: 'ask',
            repeat: false,
            enabled: true,
            when: { type: 'roundStart', round: 1 },
        });
        expect(t.actions).toHaveLength(1);
        expect(result.current.dirty).toBe(true);
    });

    it('updates, moves and removes', () => {
        const { result } = renderHook(() => usePlanDraft([]));

        act(() => result.current.set.add('down'));
        act(() => result.current.set.add('dead'));

        const [a, b] = result.current.triggers.map((t) => t.id);

        act(() => result.current.set.update(a, { label: 'x' }));
        expect(result.current.triggers[0].label).toBe('x');

        act(() => result.current.set.move(a, 1));
        expect(result.current.triggers.map((t) => t.id)).toEqual([b, a]);

        act(() => result.current.set.move(a, 1));
        expect(result.current.triggers.map((t) => t.id)).toEqual([b, a]);

        act(() => result.current.set.remove(b));
        expect(result.current.triggers.map((t) => t.id)).toEqual([a]);
    });

    it('reset clears dirty', () => {
        const { result } = renderHook(() => usePlanDraft([]));

        expect(result.current.dirty).toBe(false);
        act(() => result.current.set.add('roundEnd'));
        expect(result.current.dirty).toBe(true);
        act(() => result.current.reset());
        expect(result.current.triggers).toEqual([]);
        expect(result.current.dirty).toBe(false);
    });
});
