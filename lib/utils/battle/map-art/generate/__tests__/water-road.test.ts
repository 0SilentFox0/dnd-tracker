import { describe, expect, it } from 'vitest';

import { BIOMES } from '../biomes';
import { floorCodes } from '../floor-codes';
import { carveRoad, carveWater, waterRoadPass } from '../passes/water-road';
import { biomeOf, draftOf, params, rngFor } from './helpers';

import { parseCellKey } from '@/lib/utils/battle/grid/geometry';

const biome = BIOMES.forest;

const deep = new Set(floorCodes(biome.water.deep));

const shallow = new Set(floorCodes(biome.water.shallow));

const run = (over = {}, cols = 30, rows = 30) => {
    const p = params(over);

    const d = draftOf(cols, rows);

    waterRoadPass(d, p, biomeOf(p), rngFor(p));

    return d;
};

const STEPS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];

function connected(
    keys: Set<string>,
    from: (x: number, y: number) => boolean,
    to: (x: number, y: number) => boolean
): boolean {
    const seen = new Set<string>();

    const queue = [...keys].filter((k) => {
        const { x, y } = parseCellKey(k);

        return from(x, y);
    });

    queue.forEach((k) => seen.add(k));

    while (queue.length) {
        const { x, y } = parseCellKey(queue.pop() as string);

        if (to(x, y)) return true;

        for (const [dx, dy] of STEPS) {
            const k = `${x + dx}:${y + dy}`;

            if (keys.has(k) && !seen.has(k)) {
                seen.add(k);
                queue.push(k);
            }
        }
    }

    return false;
}

describe('waterRoadPass', () => {
    it('does nothing without water or road', () => {
        const d = run();

        expect(d.floor.every((c) => c === 0)).toBe(true);
        expect(d.keepClear.size).toBe(0);
    });

    it('paints deep and shallow water and keeps it clear', () => {
        const d = run({ water: true });

        const codes = new Set(d.floor);

        expect([...codes].some((c) => deep.has(c))).toBe(true);
        expect([...codes].some((c) => shallow.has(c))).toBe(true);

        const painted = d.floor.reduce((n, c) => n + (c ? 1 : 0), 0);

        expect(d.keepClear.size).toBe(painted);
    });

    it('lays a connected road from edge to edge', () => {
        const d = run({ road: true });

        expect(
            connected(
                d.keepClear,
                (x) => x === 0,
                (x) => x === 29
            )
        ).toBe(true);
    });

    it('never leaves deep water under the road', () => {
        for (let seed = 1; seed <= 15; seed++) {
            const p = params({ seed, water: true, road: true });

            const d = draftOf(30, 30);

            carveWater(d, biomeOf(p), rngFor(p));

            for (const key of carveRoad(d, biomeOf(p), rngFor(p))) {
                const { x, y } = parseCellKey(key);

                expect(deep.has(d.floor[y * 30 + x])).toBe(false);
            }
        }
    });

    it('spans the long side of a thin map and stays in bounds', () => {
        const d = run({ road: true, water: true }, 60, 4);

        const cells = [...d.keepClear].map((k) => parseCellKey(k));

        expect(Math.min(...cells.map((c) => c.x))).toBe(0);
        expect(Math.max(...cells.map((c) => c.x))).toBe(59);

        for (const c of cells) {
            expect(c.y).toBeGreaterThanOrEqual(0);
            expect(c.y).toBeLessThan(4);
        }

        const tall = run({ road: true }, 4, 60);

        expect(
            connected(
                tall.keepClear,
                (_x, y) => y === 0,
                (_x, y) => y === 59
            )
        ).toBe(true);
    });

    it('survives a 4x4 map with everything on', () => {
        expect(() => run({ water: true, road: true }, 4, 4)).not.toThrow();
    });

    it('is deterministic for a seed', () => {
        const a = run({ seed: 3, water: true, road: true });

        const b = run({ seed: 3, water: true, road: true });

        expect([...a.floor]).toEqual([...b.floor]);
        expect([...a.keepClear]).toEqual([...b.keepClear]);
    });
});

describe('carveRoad bookkeeping', () => {
    it('records the road cells on the draft', () => {
        const p = params({ road: true });

        const d = draftOf(30, 30);

        const keys = carveRoad(d, biomeOf(p), rngFor(p));

        expect(d.road).toEqual(new Set(keys));
    });

    it('turns every cell of a road over deep water into a ford', () => {
        const p = params({ road: true });

        const d = draftOf(30, 30);

        d.floor.fill(floorCodes(biome.water.deep)[0]);

        const keys = carveRoad(d, biomeOf(p), rngFor(p));

        for (const key of keys) {
            const { x, y } = parseCellKey(key);

            expect(shallow.has(d.floor[y * 30 + x])).toBe(true);
        }
    });
});

describe('road versus a band river', () => {
    const extent = (keys: Iterable<string>) => {
        const cells = [...keys].map((k) => parseCellKey(k));

        const xs = cells.map((c) => c.x);

        const ys = cells.map((c) => c.y);

        return { w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
    };

    it('runs perpendicular to a band river and crosses it with a ford', () => {
        const [cols, rows] = [36, 20];

        const seen = { horizontal: 0, vertical: 0 };

        for (let seed = 1; seed <= 80; seed++) {
            const p = params({ seed, water: true, road: true });

            const d = draftOf(cols, rows);

            const rnd = rngFor(p);

            carveWater(d, biomeOf(p), rnd);

            const riverCells = d.keepClear.size
                ? [...d.keepClear].filter((k) => {
                      const { x, y } = parseCellKey(k);

                      return deep.has(d.floor[y * cols + x]);
                  })
                : [];

            const river = extent(riverCells);

            const horizontalRiver = river.w === cols;

            const verticalRiver = river.h === rows;

            if (!horizontalRiver && !verticalRiver) continue;

            const roadKeys = carveRoad(d, biomeOf(p), rnd);

            const road = extent(roadKeys);

            if (horizontalRiver) {
                seen.horizontal++;
                expect(road.h, `seed ${seed}`).toBe(rows);
            } else {
                seen.vertical++;
                expect(road.w, `seed ${seed}`).toBe(cols);
            }

            expect(
                roadKeys.some((k) => {
                    const { x, y } = parseCellKey(k);

                    return shallow.has(d.floor[y * cols + x]);
                }),
                `ford ${seed}`
            ).toBe(true);
        }

        expect(seen.horizontal).toBeGreaterThan(3);
        expect(seen.vertical).toBeGreaterThan(3);
    });

    it('keeps the long-side road when there is no band river', () => {
        const p = params({ seed: 5, road: true });

        const d = draftOf(36, 20);

        const keys = carveRoad(d, biomeOf(p), rngFor(p));

        expect(extent(keys).w).toBe(36);
    });
});
