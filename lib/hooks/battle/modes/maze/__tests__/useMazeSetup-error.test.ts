// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazeSetup } from '../useMazeSetup';

import type { BattleMapConfig } from '@/types/battle-grid';

vi.mock('@/lib/utils/battle/modes/maze', async (importActual) => ({
    ...(await importActual<object>()),
    mazeSetupMap: () => ({ error: 'battleActions.maze.generationFailed' }),
}));

describe('useMazeSetup errors', () => {
    it('keeps the map and exposes the error when generation fails', () => {
        const onChange = vi.fn();

        const { result } = renderHook(() =>
            useMazeSetup({ map: { cols: 12, rows: 8 } as BattleMapConfig, onChange })
        );

        act(() => result.current.generate());

        expect(onChange).not.toHaveBeenCalled();
        expect(result.current.error).toEqual({
            message: 'battleActions.maze.generationFailed',
        });
    });
});
