// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useWorldTools, worldBrushRange } from '../useWorldTools';

import { pathWidthRange } from '@/lib/utils/terrain/paths/smooth';

const SIZE = { w: 1536, h: 1024 };

describe('brush size', () => {
    it('is relative to the long edge: [long/400, long/12], default long/60', () => {
        expect(worldBrushRange(SIZE)).toEqual({ min: 1536 / 400, max: 1536 / 12, initial: 1536 / 60 });
        expect(worldBrushRange({ w: 800, h: 3000 })).toEqual({ min: 7.5, max: 250, initial: 50 });
    });

    it('starts at the default and clamps into the range', () => {
        const { result } = renderHook(() => useWorldTools(SIZE));

        expect(result.current.state.size).toBeCloseTo(1536 / 60);

        act(() => result.current.set({ size: 1 }));
        expect(result.current.state.size).toBeCloseTo(1536 / 400);

        act(() => result.current.set({ size: 9999 }));
        expect(result.current.state.size).toBeCloseTo(1536 / 12);
    });
});

describe('path width range', () => {
    it('matches the map-relative ranges and keeps the default inside', () => {
        expect(pathWidthRange('river', SIZE)).toMatchObject({ min: 1536 / 1200, max: 1536 / 120 });
        expect(pathWidthRange('road', SIZE)).toMatchObject({ min: 1536 / 1600, max: 1536 / 250 });

        for (const kind of ['river', 'road'] as const) {
            const r = pathWidthRange(kind, SIZE);

            expect(r.initial).toBeGreaterThanOrEqual(r.min);
            expect(r.initial).toBeLessThanOrEqual(r.max);
        }
    });
});
