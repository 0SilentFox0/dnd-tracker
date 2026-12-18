// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useWorldTools, WORLD_BRUSH_REF_RADIUS } from '../useWorldTools';

import { refScale, type WorldScale } from '@/lib/constants/terrain/world-channels';
import { pathWidthRange } from '@/lib/utils/terrain/paths/smooth';

const SIZE = { w: 1536, h: 1024 };

describe('default brush size', () => {
    it.each([1, 2, 3, 4] as WorldScale[])('stays 30 ref-px and inside the range at scale %i', (scale) => {
        const { result } = renderHook(() => useWorldTools(SIZE));

        act(() => result.current.set({ worldScale: scale }));

        const refPx = result.current.state.size * refScale(SIZE, scale);

        expect(refPx).toBeCloseTo(WORLD_BRUSH_REF_RADIUS.initial, 5);
        expect(refPx).toBeGreaterThanOrEqual(WORLD_BRUSH_REF_RADIUS.min);
        expect(refPx).toBeLessThan(WORLD_BRUSH_REF_RADIUS.max);
    });

    it.each([1, 3])('path width default is inside its range at scale %i', (scale) => {
        for (const kind of ['river', 'road'] as const) {
            const r = pathWidthRange(kind, SIZE, scale);

            expect(r.initial).toBeGreaterThanOrEqual(r.min);
            expect(r.initial).toBeLessThanOrEqual(r.max);
        }
    });
});
