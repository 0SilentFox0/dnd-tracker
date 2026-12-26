import { describe, expect, it } from 'vitest';

import { carpetBudget, type CarpetLayer, carpetScatter } from '../carpet';

const CELL = { x: 10, y: 6 };

const layer = (over: Partial<CarpetLayer> = {}, fill = 1, w = 100, h = 100): CarpetLayer => ({
    field: new Float32Array(w * h).fill(fill),
    w,
    h,
    cell: CELL,
    lo: 0.35,
    hi: 0.6,
    size: { edge: 0.8, core: 1, jitter: 0.15 },
    clusterK: 0,
    salt: 7,
    ...over,
});

const scene = { w: 2000, h: 1200 };

describe('carpetScatter', () => {
    it('fills a full field without holes and at the expected density', () => {
        const pts = carpetScatter(layer(), scene, 1);

        const expected = (scene.w / CELL.x) * (scene.h / CELL.y);

        expect(Math.abs(pts.length - expected) / expected).toBeLessThan(0.1);

        const bins = new Set(pts.map((p) => `${Math.floor(p.x / (CELL.x * 2))},${Math.floor(p.y / (CELL.y * 2))}`));

        for (let bx = 10; bx < 90; bx++) {
            for (let by = 10; by < 90; by++) expect(bins.has(`${bx},${by}`)).toBe(true);
        }
    });

    it('returns nothing for an empty field', () => {
        expect(carpetScatter(layer({}, 0), scene, 1)).toEqual([]);
    });

    it('is deterministic per seed', () => {
        const a = carpetScatter(layer({ clusterK: 0.6 }, 0.5), scene, 3);

        expect(carpetScatter(layer({ clusterK: 0.6 }, 0.5), scene, 3)).toEqual(a);
        expect(carpetScatter(layer({ clusterK: 0.6 }, 0.5), scene, 4)).not.toEqual(a);
    });

    it('draws core stamps larger than edge stamps', () => {
        const w = 100;

        const field = new Float32Array(w * w);

        for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) field[y * w + x] = x < 50 ? 1 : 0.5;

        const pts = carpetScatter(layer({ field, size: { edge: 0.8, core: 1, jitter: 0.15 } }), scene, 2);

        const mean = (list: typeof pts) => list.reduce((a, p) => a + p.s, 0) / list.length;

        expect(mean(pts.filter((p) => p.d >= 0.99))).toBeGreaterThan(mean(pts.filter((p) => p.d < 0.7)) + 0.05);
    });

    it('edge clumping raises the block-count variance', () => {
        const field = new Float32Array(100 * 100).fill(0.45);

        const variance = (k: number) => {
            const pts = carpetScatter(layer({ field, clusterK: k }), scene, 5);

            const bins = new Map<string, number>();

            for (const p of pts) {
                const key = `${Math.floor(p.x / (CELL.x * 4))},${Math.floor(p.y / (CELL.y * 4))}`;

                bins.set(key, (bins.get(key) ?? 0) + 1);
            }

            const counts: number[] = [];

            for (let bx = 0; bx < scene.w / (CELL.x * 4); bx++) {
                for (let by = 0; by < scene.h / (CELL.y * 4); by++) counts.push(bins.get(`${bx},${by}`) ?? 0);
            }

            const m = counts.reduce((a, b) => a + b, 0) / counts.length;

            return counts.reduce((a, c) => a + (c - m) ** 2, 0) / counts.length / (m || 1);
        };

        expect(variance(0.6)).toBeGreaterThan(variance(0));
    });

    it('survives degenerate fields', () => {
        const thin = layer({ field: new Float32Array(50).fill(1), w: 1, h: 50 });

        const pts = carpetScatter(thin, scene, 1);

        expect(pts.length).toBeGreaterThan(0);
        expect(pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.s))).toBe(true);

        const nan = layer({ field: new Float32Array(100 * 100).fill(NaN) });

        expect(carpetScatter(nan, scene, 1)).toEqual([]);
        expect(carpetScatter(layer({ w: 0, h: 0, field: new Float32Array(0) }), scene, 1)).toEqual([]);
    });
});

describe('carpetBudget', () => {
    it('is 1 under the limit and sqrt(n/max) above it', () => {
        const l = layer();

        const n = (scene.w / CELL.x) * (scene.h / CELL.y);

        expect(carpetBudget([l], scene, n * 2)).toBe(1);

        const m = carpetBudget([l], scene, n / 4);

        expect(Math.abs(m - 2) / 2).toBeLessThan(0.05);

        const scaled = carpetScatter({ ...l, cell: { x: CELL.x * m, y: CELL.y * m } }, scene, 1);

        expect(scaled.length).toBeLessThanOrEqual((n / 4) * 1.15);
    });
});
