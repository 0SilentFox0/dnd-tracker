import { describe, expect, it } from 'vitest';

import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { scatterCarpets } from '@/lib/utils/terrain/world/stamps/carpet-scatter';

const catalog = Object.fromEntries(
    ['tree', 'pine', 'pine-snow', 'palm', 'tree-dead', 'mountain', 'mountain-snow', 'hill', 'dune', 'rock', 'cactus', 'boulder'].map((c) => [
        c,
        { variants: [`${c}-0`, `${c}-1`] },
    ]),
);

const MW = 256;

const MH = 192;

function fill(set: MaskSet, c: WorldChannel, pred: (x: number, y: number) => boolean = () => true) {
    const { mask, channel } = worldSlot(c);

    for (let y = 0; y < set.h; y++) {
        for (let x = 0; x < set.w; x++) if (pred(x, y)) set.data[mask][(y * set.w + x) * 4 + channel] = 255;
    }
}

const world = (...layers: [WorldChannel, ((x: number, y: number) => boolean)?][]) => {
    const set = createMaskSet(MW, MH, 3);

    fill(set, 'land');
    layers.forEach(([c, p]) => fill(set, c, p));

    return set;
};

const size = { w: 1536, h: 1024 };

const run = (set: MaskSet, ws = 1, seed = 3) => scatterCarpets(set, size, seed, 'color', { worldScale: ws, catalog });

describe('scatterCarpets', () => {
    it('returns nothing for an empty world', () => {
        expect(run(createMaskSet(MW, MH, 3))).toEqual([]);
        expect(run(world())).not.toContain(undefined);
    });

    it('fills the core of a solid forest and sorts by y', () => {
        const out = run(world(['forest']));

        const B = 24;

        const hit = new Set(out.map((s) => `${Math.floor(s.x / B)}:${Math.floor(s.y / B)}`));

        let blocks = 0;

        let filled = 0;

        for (let bx = Math.ceil(300 / B); bx < 1200 / B; bx++) {
            for (let by = Math.ceil(300 / B); by < 700 / B; by++) {
                blocks++;

                if (hit.has(`${bx}:${by}`)) filled++;
            }
        }

        expect(out.length).toBeGreaterThan(5000);
        expect(out.every((s, i) => i === 0 || out[i - 1].y <= s.y)).toBe(true);
        expect(filled / blocks).toBeGreaterThanOrEqual(0.9);
        expect(out.every((s) => s.f === 0 || s.f === 1)).toBe(true);
    });

    it('is deterministic per seed', () => {
        expect(run(world(['forest']))).toEqual(run(world(['forest'])));
        expect(run(world(['forest']), 1, 4)).not.toEqual(run(world(['forest'])));
    });

    it('puts mountains in the mountain band, hills only at its border or on a hills mask', () => {
        const band = (_x: number, y: number) => y >= 70 && y < 110;

        const out = run(world(['mount', band]));

        const y0 = (70 / MH) * size.h;

        const y1 = (110 / MH) * size.h;

        expect(out.length).toBeGreaterThan(0);
        expect(out.every((s) => s.cat === 'mountain' || s.cat === 'hill')).toBe(true);
        expect(out.some((s) => s.cat === 'mountain')).toBe(true);
        expect(out.filter((s) => s.cat === 'hill').every((s) => s.y < y0 + 40 || s.y > y1 - 40)).toBe(true);
    });

    it('snow without forest gives sparse pine-snow only', () => {
        const forest = run(world(['forest'])).length;

        const snow = run(world(['snow']));

        expect(snow.length).toBeGreaterThan(0);
        expect(new Set(snow.map((s) => s.cat))).toEqual(new Set(['pine-snow']));
        expect(snow.length).toBeLessThan(forest * 0.4);
    });

    it('keeps a x4 world under the stamp cap', () => {
        expect(run(world(['forest']), 4).length).toBeLessThanOrEqual(ATLAS_CARPET.maxStamps);
        expect(run(world(['forest', (x) => x < 40]), 1).length).toBeLessThanOrEqual(ATLAS_CARPET.maxStamps);
    });

    it('grows the count by about worldScale, not its square, under the cap', () => {
        const part = (ws: number) => run(world(['forest', (x, y) => x < 60 && y < 40]), ws).length;

        const ratio = part(4) / part(1);

        expect(ratio).toBeGreaterThan(3);
        expect(ratio).toBeLessThan(5);
    });

    it('survives NaN-free on a 1x1 mask', () => {
        const set = createMaskSet(1, 1, 3);

        fill(set, 'land');
        fill(set, 'forest');
        expect(run(set).every((s) => Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.s))).toBe(true);
    });
});
