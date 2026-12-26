// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazeSetup } from '../useMazeSetup';

import { DEFAULT_MAP_BACKGROUND } from '@/lib/constants/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const MAP = {
    cols: 12,
    rows: 8,
    background: DEFAULT_MAP_BACKGROUND,
} as BattleMapConfig;

describe('useMazeSetup', () => {
    it('keeps the stored "place all" of the maze it opens', () => {
        const onChange = vi.fn();

        const map = { ...MAP, maze: { placeAll: true } } as BattleMapConfig;

        const { result } = renderHook(() => useMazeSetup({ map, onChange }));

        expect(result.current.form.placeAll).toBe(true);

        act(() => result.current.generate());

        expect(onChange.mock.calls[0][0].maze.placeAll).toBe(true);
    });

    it('opens with the settings of the maze it was given', () => {
        const map = {
            ...MAP,
            cols: 30,
            rows: 30,
            maze: {
                walls: [],
                shape: 'circle',
                difficulty: 'hard',
                teleports: [
                    [{}, {}],
                    [{}, {}],
                    [{}, {}],
                ],
                look: { lights: [{}, {}] },
            },
        } as unknown as BattleMapConfig;

        const { result } = renderHook(() =>
            useMazeSetup({ map, onChange: vi.fn() })
        );

        expect(result.current.form).toMatchObject({
            size: 30,
            shape: 'circle',
            difficulty: 'hard',
            teleportPairs: 3,
            lamps: { preset: 'torch', count: 2 },
        });
    });

    it('regenerates with the new size', () => {
        const onChange = vi.fn();

        const { result } = renderHook(() =>
            useMazeSetup({ map: MAP, onChange })
        );

        act(() => result.current.setForm((f) => ({ ...f, size: 10 })));
        act(() => result.current.generate());

        expect(onChange.mock.calls[0][0]).toMatchObject({ cols: 10, rows: 10 });
    });

    it('fills the whole maze by dropping painted cells and zones', () => {
        const onChange = vi.fn();

        const map = {
            ...MAP,
            maze: {
                look: {
                    floor: 3,
                    wall: 'a',
                    paint: { '0,0': 'x' },
                    zones: [{}],
                },
            },
        } as unknown as BattleMapConfig;

        const { result } = renderHook(() => useMazeSetup({ map, onChange }));

        expect(result.current.nothingToFill).toBe(false);

        act(() => result.current.fillAll());

        const { look } = onChange.mock.calls[0][0].maze;

        expect(look).toMatchObject({ floor: 3, wall: 'a', zones: [] });
        expect(look.paint).toBeUndefined();
    });

    it('has nothing to fill on a uniform maze', () => {
        const map = {
            ...MAP,
            maze: { look: { floor: 3, wall: 'a' } },
        } as unknown as BattleMapConfig;

        const { result } = renderHook(() =>
            useMazeSetup({ map, onChange: vi.fn() })
        );

        expect(result.current.nothingToFill).toBe(true);
    });
});
