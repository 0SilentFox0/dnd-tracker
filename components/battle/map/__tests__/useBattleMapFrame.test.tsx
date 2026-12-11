// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useBattleMapFrame } from '../useBattleMapFrame';

import { UNIT } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

const map = { cols: 24, rows: 14 } as BattleMapConfig;

describe('useBattleMapFrame pxPerUnit', () => {
    it('matches the rendered cell size when the phone map is rotated', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(map, { width: 300, height: 640 }, true, 'square')
        );

        const { renderedFit, pxPerUnit } = result.current;

        expect(renderedFit.rotated).toBe(true);
        expect(pxPerUnit * UNIT).toBeCloseTo(renderedFit.width / map.rows, 5);
    });

    it('uses the width over columns when not rotated', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(
                map,
                { width: 1200, height: 700 },
                false,
                'square'
            )
        );

        const { renderedFit, pxPerUnit } = result.current;

        expect(renderedFit.rotated).toBe(false);
        expect(pxPerUnit * UNIT).toBeCloseTo(renderedFit.width / map.cols, 5);
    });
});

describe('useBattleMapFrame zoom bounds', () => {
    const big = { cols: 40, rows: 40 } as BattleMapConfig;

    const avail = { width: 900, height: 700 };

    it('lets the DM zoom out until the whole map is visible', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(big, avail, false, 'square', {
                isDM: true,
                lockCells: null,
            })
        );

        expect(result.current.cameraMode).toBe(true);
        expect(result.current.frame?.bounds.min).toBeLessThan(1);
    });

    it('keeps the minimum at 1 for players without a window', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(big, avail, false, 'square')
        );

        expect(result.current.frame?.bounds.min).toBe(1);
    });

    it('fixes zoom and forces camera mode for a player window', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(big, avail, false, 'square', {
                isDM: false,
                lockCells: 20,
            })
        );

        const bounds = result.current.frame?.bounds;

        expect(result.current.cameraMode).toBe(true);
        expect(bounds?.min).toBe(bounds?.max);
    });
});

describe('useBattleMapFrame DM zoom-out on a cropped fit', () => {
    const small = { cols: 20, rows: 20 } as BattleMapConfig;

    const avail = { width: 900, height: 600 };

    it('lets the DM zoom out a 20x20 map until it is fully visible', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(small, avail, false, 'square', {
                isDM: true,
                lockCells: null,
            })
        );

        expect(result.current.frame?.bounds.min).toBeLessThan(0.8);
    });

    it('keeps the player minimum at 1', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(small, avail, false, 'square')
        );

        expect(result.current.frame?.bounds.min).toBe(1);
    });

    it('clips a player window to a square so nothing outside 20x20 shows', () => {
        const { result } = renderHook(() =>
            useBattleMapFrame(small, avail, false, 'square', {
                isDM: false,
                lockCells: 20,
            })
        );

        expect(result.current.box).toEqual({ width: 600, height: 600 });
        expect(result.current.frame?.avail).toEqual({ width: 600, height: 600 });
    });
});
