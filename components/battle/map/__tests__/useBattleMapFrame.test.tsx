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
