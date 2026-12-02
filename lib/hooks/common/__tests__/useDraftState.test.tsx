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

    it('resets when the dialog reopens', () => {
        const { result, rerender } = renderHook(
            ({ open }) => useDraftState({ name: 'a' }, open),
            { initialProps: { open: true } }
        );

        act(() => result.current.set('name', 'b'));
        rerender({ open: false });
        rerender({ open: true });

        expect(result.current.draft).toEqual({ name: 'a' });
    });

    it('resets when initial changes by value but not by identity', () => {
        const { result, rerender } = renderHook(
            ({ v }) => useDraftState({ name: v }),
            { initialProps: { v: 'a' } }
        );

        act(() => result.current.set('name', 'x'));
        rerender({ v: 'a' });

        expect(result.current.draft.name).toBe('x');

        rerender({ v: 'c' });

        expect(result.current.draft.name).toBe('c');
    });
});
