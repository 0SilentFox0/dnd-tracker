// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useUndoStack } from '../useUndoStack';

describe('useUndoStack', () => {
    it('undoes and redoes deltas in order and clears redo on push', () => {
        const { result } = renderHook(() => useUndoStack<string>({ limit: 5 }));

        act(() => {
            result.current.push('a');
            result.current.push('b');
        });
        expect(result.current.canUndo).toBe(true);
        expect(result.current.canRedo).toBe(false);

        let popped: string | undefined;

        act(() => {
            popped = result.current.undo();
        });
        expect(popped).toBe('b');
        expect(result.current.canRedo).toBe(true);

        act(() => {
            popped = result.current.redo();
        });
        expect(popped).toBe('b');

        act(() => {
            result.current.undo();
            result.current.push('c');
        });
        expect(result.current.canRedo).toBe(false);
    });

    it('swaps in the counterpart for snapshot-style entries', () => {
        const { result } = renderHook(() => useUndoStack<number>({ limit: 5 }));

        act(() => result.current.push(1));

        let prev: number | undefined;

        act(() => {
            prev = result.current.undo(2);
        });
        expect(prev).toBe(1);

        act(() => {
            prev = result.current.redo(1);
        });
        expect(prev).toBe(2);
    });

    it('caps history at the limit, returns undefined when empty, and clears', () => {
        const { result } = renderHook(() => useUndoStack<number>({ limit: 2 }));

        expect(result.current.undo()).toBeUndefined();
        expect(result.current.redo()).toBeUndefined();

        act(() => {
            result.current.push(1);
            result.current.push(2);
            result.current.push(3);
        });

        const seen: (number | undefined)[] = [];

        act(() => {
            seen.push(result.current.undo(), result.current.undo(), result.current.undo());
        });
        expect(seen).toEqual([3, 2, undefined]);

        act(() => result.current.clear());
        expect(result.current.canUndo).toBe(false);
        expect(result.current.canRedo).toBe(false);
    });

    it('drops only the redo side', () => {
        const { result } = renderHook(() => useUndoStack<number>({ limit: 3 }));

        act(() => {
            result.current.push(1);
            result.current.undo();
        });
        expect(result.current.canRedo).toBe(true);

        act(() => result.current.dropRedo());
        expect(result.current.canRedo).toBe(false);
    });
});
