// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazeCellStroke } from '../useMazeCellStroke';

describe('useMazeCellStroke', () => {
    it('queues a second stroke until the first settles, then sends it once', async () => {
        const settles: (() => void)[] = [];

        const commit = vi.fn((_cells, onSettled: () => void) => {
            settles.push(onSettled);
        });

        const { result } = renderHook(() => useMazeCellStroke(commit));

        act(() => result.current.begin({ x: 1, y: 1 }));
        act(() => result.current.end());

        act(() => result.current.begin({ x: 2, y: 2 }));
        act(() => result.current.enter({ x: 3, y: 2 }));
        act(() => result.current.end());

        expect(commit).toHaveBeenCalledTimes(1);
        expect(result.current.pending.size).toBe(3);

        await act(async () => {
            settles[0]();
            await new Promise((r) => setTimeout(r, 5));
        });

        expect(commit).toHaveBeenCalledTimes(2);
        expect(commit.mock.calls[1][0]).toEqual([
            { x: 2, y: 2 },
            { x: 3, y: 2 },
        ]);

        await act(async () => settles[1]());

        expect(result.current.pending.size).toBe(0);
    });
});
