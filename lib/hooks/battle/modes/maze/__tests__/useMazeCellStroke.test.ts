// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazeCellStroke } from '../useMazeCellStroke';

describe('useMazeCellStroke', () => {
    it('previews the pointer stroke and commits its cells on end', () => {
        const commit = vi.fn();

        const { result } = renderHook(() =>
            useMazeCellStroke({ commit, pending: new Map() })
        );

        act(() => result.current.begin({ x: 1, y: 1 }));
        act(() => result.current.enter({ x: 2, y: 1 }));
        act(() => result.current.enter({ x: 2, y: 1 }));

        expect(result.current.pending.size).toBe(2);

        act(() => result.current.end());

        expect(commit).toHaveBeenCalledWith([
            { x: 1, y: 1 },
            { x: 2, y: 1 },
        ]);
        expect(result.current.pending.size).toBe(0);
    });

    it('shows cells in flight together with the live preview', () => {
        const pending = new Map([['5:5', { x: 5, y: 5 }]]);

        const { result } = renderHook(() =>
            useMazeCellStroke({ commit: vi.fn(), pending })
        );

        act(() => result.current.begin({ x: 1, y: 1 }));

        expect(result.current.pending.size).toBe(2);
    });
});
