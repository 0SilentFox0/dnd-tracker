// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLookStroke } from '../useLookStroke';

describe('useLookStroke', () => {
    it('queues a second batch until the first settles, then sends the merged rest once', async () => {
        const settles: (() => void)[] = [];

        const commit = vi.fn((_cells, onSettled: () => void) => {
            settles.push(onSettled);
        });

        const { result } = renderHook(() => useLookStroke(commit));

        act(() => result.current.commit([{ x: 1, y: 1 }]));

        act(() => result.current.commit([{ x: 2, y: 2 }]));
        act(() => result.current.commit([{ x: 3, y: 2 }, { x: 2, y: 2 }]));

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

    it('ignores an empty batch', () => {
        const commit = vi.fn();

        const { result } = renderHook(() => useLookStroke(commit));

        act(() => result.current.commit([]));

        expect(commit).not.toHaveBeenCalled();
    });
});
