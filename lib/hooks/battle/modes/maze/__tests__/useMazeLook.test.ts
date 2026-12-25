// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazeLook } from '../useMazeLook';
import { IDLE_MAZE_TOOL, type MazeToolState } from '../useMazeToolState';

import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';

describe('useMazeLook', () => {
    it('a lamp on a maze without a look does not floor the maze', () => {
        const send = vi.fn();

        const toolState: MazeToolState = {
            state: { ...IDLE_MAZE_TOOL, paint: { brush: 'cell', floor: 1 }, pendingLight: null },
            patch: vi.fn(),
        } as unknown as MazeToolState;

        const { result } = renderHook(() =>
            useMazeLook({ maze: emptyMaze(), grid: { cols: 6, rows: 6 }, toolState, send })
        );

        act(() => result.current.clickLight({ x: 1, y: 1 }));

        expect(send.mock.calls[0][0].look).toMatchObject({ floor: 0, wall: '' });
        expect(send.mock.calls[0][0].look.lights).toHaveLength(1);
    });
});
