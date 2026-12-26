// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useDraftState } from '@/lib/hooks/common';

describe('useDraftState', () => {
    it('starts from the initial value and is not dirty', () => {
        const { result } = renderHook(() => useDraftState({ name: 'a' }));

        expect(result.current.draft).toEqual({ name: 'a' });
        expect(result.current.isDirty).toBe(false);
    });

    it('set updates one field and marks dirty', () => {
        const { result } = renderHook(() => useDraftState({ name: 'a', n: 1 }));

        act(() => result.current.set('name', 'b'));

        expect(result.current.draft).toEqual({ name: 'b', n: 1 });
        expect(result.current.isDirty).toBe(true);
    });

    it('reset restores the initial value', () => {
        const { result } = renderHook(() => useDraftState({ name: 'a' }));

        act(() => result.current.set('name', 'b'));
        act(() => result.current.reset());

        expect(result.current.draft).toEqual({ name: 'a' });
        expect(result.current.isDirty).toBe(false);
    });

    it('keeps the draft when initial changes or on rerender', () => {
        const { result, rerender } = renderHook(
            ({ v }) => useDraftState({ name: v }),
            { initialProps: { v: 'a' } }
        );

        act(() => result.current.set('name', 'x'));
        rerender({ v: 'a' });
        rerender({ v: 'c' });

        expect(result.current.draft.name).toBe('x');
    });
});
