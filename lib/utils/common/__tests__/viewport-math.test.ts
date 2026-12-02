import { describe, expect, it } from 'vitest';

import {
    clampAxisOffset,
    clampOffset,
    focusAt,
    INITIAL_VIEWPORT,
    wheelDeltaPx,
    zoomAt,
} from '@/lib/utils/common/viewport-math';

const bounds = { min: 1, max: 3 };

describe('viewport-math', () => {
    it('зум обмежується межами, зсув не виходить за карту', () => {
        expect(zoomAt(INITIAL_VIEWPORT, 10, 0, 0, 100, 100, bounds).zoom).toBe(
            3
        );
        expect(clampOffset(50, 2, 100)).toBe(0);
        expect(clampOffset(-500, 2, 100)).toBe(-100);
    });

    it('зум у точці лишає її на місці', () => {
        const v = zoomAt(INITIAL_VIEWPORT, 2, 50, 50, 100, 100, bounds);

        expect(v).toEqual({ zoom: 2, x: -50, y: -50 });
    });

    it('lets a cropped map pan to both edges at default zoom', () => {
        expect(clampOffset(500, 1, 400, 50)).toBe(50);
        expect(clampOffset(-500, 1, 400, 50)).toBe(-50);
        expect(clampOffset(-500, 0.5, 400, 50)).toBe(100);
        expect(
            focusAt(INITIAL_VIEWPORT, 0, 1, 1, 400, 300, {
                ...bounds,
                crop: { x: 50, y: 0 },
            })
        ).toEqual({
            zoom: 1,
            x: 50,
            y: 0,
        });
    });

    it('focusAt центрує точку й не зменшує поточний зум', () => {
        expect(
            focusAt({ zoom: 2, x: 0, y: 0 }, 0.5, 0.5, 1, 100, 100, bounds)
        ).toEqual({ zoom: 2, x: -50, y: -50 });
    });
});

describe('clampAxisOffset', () => {
    const cases: [string, number, number, number, number, number, number][] = [
        ['centres content narrower than avail', 50, 400, 300, 0, 0, 50],
        ['clamps to the near edge', 50, 400, 800, 0, 0, 0],
        ['clamps to the far edge', -999, 400, 800, 0, 0, -400],
        ['inset lets pan reach the cropped edge', 500, 1200, 1200, 100, 0, 100],
        ['inset far edge', -500, 1200, 1200, 100, 0, -100],
        ['pad widens the bounds', -999, 1000, 1500, 0, 20, -520],
    ];

    it.each(cases)('%s', (_n, offset, avail, span, inset, pad, expected) => {
        expect(clampAxisOffset(offset, avail, span, inset, pad)).toBe(expected);
    });

    it('matches clampOffset in crop mode', () => {
        for (const zoom of [0.5, 1, 1.5, 3])
            for (const crop of [0, 40, 150])
                for (const o of [-900, -120, 0, 35, 500])
                    expect(
                        clampAxisOffset(o, 400, zoom * 400, crop)
                    ).toBeCloseTo(clampOffset(o, zoom, 400, crop), 9);
    });
});

describe('wheelDeltaPx', () => {
    it('passes pixel deltas through and caps them', () => {
        expect(wheelDeltaPx({ deltaY: 30, deltaMode: 0 })).toBe(30);
        expect(wheelDeltaPx({ deltaY: 900, deltaMode: 0 })).toBe(120);
        expect(wheelDeltaPx({ deltaY: -900, deltaMode: 0 })).toBe(-120);
    });

    it('converts line mode to pixels', () => {
        expect(wheelDeltaPx({ deltaY: 3, deltaMode: 1 })).toBe(48);
        expect(wheelDeltaPx({ deltaY: -20, deltaMode: 1 })).toBe(-120);
    });
});
