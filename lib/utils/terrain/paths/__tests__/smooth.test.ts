import { describe, expect, it } from 'vitest';

import { createPathDraft } from '@/lib/utils/terrain/paths/draft';
import { pathAt, pathWidthRange, simplify, smoothStroke } from '@/lib/utils/terrain/paths/smooth';
import type { Pt } from '@/lib/utils/terrain/paths/spline';

const jitter: Pt[] = Array.from({ length: 40 }, (_, i) => [i * 5, 100 + (i % 2 ? 1.5 : -1.5)]);

describe('smoothStroke', () => {
    it('collapses a jittery straight line to few control points', () => {
        expect(simplify(jitter, 0.35 * 10).length).toBeLessThanOrEqual(3);
    });

    it('keeps the endpoints and spaces points near the width', () => {
        const out = smoothStroke(jitter, 10);

        expect(out[0]).toEqual(jitter[0]);
        expect(out[out.length - 1]).toEqual(jitter[jitter.length - 1]);

        for (let i = 1; i < out.length - 1; i++) {
            const gap = Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);

            expect(gap).toBeGreaterThan(5);
            expect(gap).toBeLessThan(15);
        }
    });

    it('returns fewer than two points as is', () => {
        expect(smoothStroke([], 5)).toEqual([]);
        expect(smoothStroke([[3, 4]], 5)).toEqual([[3, 4]]);
    });
});

describe('pathAt', () => {
    const paths = [
        { kind: 'river', pts: [[0, 0], [100, 0]] as Pt[], w: 4 },
        { kind: 'road', pts: [[0, 50], [100, 50]] as Pt[], w: 4 },
    ];

    it('finds the nearest path of the kind within reach', () => {
        expect(pathAt(paths, { x: 50, y: 5 }, 'river')).toBe(0);
        expect(pathAt(paths, { x: 50, y: 55 }, 'road')).toBe(1);
    });

    it('ignores other kinds and far points', () => {
        expect(pathAt(paths, { x: 50, y: 3 }, 'road')).toBe(-1);
        expect(pathAt(paths, { x: 50, y: 20 }, 'river')).toBe(-1);
    });
});

describe('pathWidthRange', () => {
    it('scales with the long edge and orders min < initial < max', () => {
        for (const kind of ['river', 'road'] as const) {
            const r = pathWidthRange(kind, { w: 1000, h: 3000 });

            expect(r.min).toBeLessThan(r.initial);
            expect(r.initial).toBeLessThan(r.max);
        }

        expect(pathWidthRange('river', { w: 2200, h: 100 }).initial).toBeCloseTo(2200 / 450);
        expect(pathWidthRange('river', { w: 2400, h: 100 })).toMatchObject({ min: 2, max: 20 });
        expect(pathWidthRange('road', { w: 2400, h: 100 })).toMatchObject({ min: 1.5, max: 9.6 });
    });
});

describe('createPathDraft', () => {
    it('notifies subscribers and unsubscribes', () => {
        const draft = createPathDraft();

        let calls = 0;

        const off = draft.subscribe(() => calls++);

        draft.set({ kind: 'river', width: 4, pts: [[0, 0]] });
        off();
        draft.set(null);

        expect(calls).toBe(1);
        expect(draft.get()).toBeNull();
    });
});
