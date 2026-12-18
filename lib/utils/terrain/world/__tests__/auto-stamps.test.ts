import { describe, expect, it } from 'vitest';

import { SNOW_LINE } from '@/lib/constants/terrain/atlas';
import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/auto-stamps';

function fill(set: MaskSet, c: WorldChannel, v = 255, pred?: (x: number, y: number) => boolean) {
    const { mask, channel } = worldSlot(c);

    for (let y = 0; y < set.h; y++) {
        for (let x = 0; x < set.w; x++) {
            if (!pred || pred(x, y)) {
                set.data[mask][(y * set.w + x) * 4 + channel] = v;
            }
        }
    }
}

const size = { w: 1536, h: 1024 };

const forested = () => {
    const set = createMaskSet(768, 512, 3);

    fill(set, 'land');
    fill(set, 'forest');

    return set;
};

describe('scatterAutoStamps world scale', () => {
    it('places about scale squared more stamps for the same masks and scene', () => {
        const base = scatterAutoStamps(forested(), size, 1, 'color', 1).length;

        for (const scale of [2, 3] as const) {
            const n = scatterAutoStamps(forested(), size, 1, 'color', scale).length;

            expect(n / base).toBeGreaterThan(scale * scale * 0.9);
            expect(n / base).toBeLessThan(scale * scale * 1.1);
        }
    });
});

describe('scatterAutoStamps', () => {
    it('returns nothing for empty masks', () => {
        expect(scatterAutoStamps(createMaskSet(768, 512, 3), size, 1, 'color')).toEqual([]);
    });

    it('fills every cell at full density, sorted by y', () => {
        const out = scatterAutoStamps(forested(), size, 1, 'color');

        expect(out).toHaveLength(154 * 103);
        expect(out.every((s) => s.x >= 0 && s.x < size.w + 10 && s.y >= 0 && s.y < size.h + 10)).toBe(true);
        expect(out.every((s, i) => i === 0 || out[i - 1].y <= s.y)).toBe(true);
    });

    it('is deterministic per seed', () => {
        const a = scatterAutoStamps(forested(), size, 1, 'color');

        expect(scatterAutoStamps(forested(), size, 1, 'color')).toEqual(a);
        expect(scatterAutoStamps(forested(), size, 2, 'color')).not.toEqual(a);
    });

    it('keeps the count when the scene is scaled', () => {
        expect(scatterAutoStamps(forested(), { w: 4096, h: 2731 }, 1, 'color').length).toBeGreaterThanOrEqual(
            154 * 103,
        );
    });

    it('makes pines on snow', () => {
        const set = forested();

        fill(set, 'snow');
        expect(scatterAutoStamps(set, size, 1, 'color').every((s) => s.kind === 'pine')).toBe(true);
    });

    it('picks desert mountains only in colour style', () => {
        const set = createMaskSet(768, 512, 3);

        fill(set, 'land');
        fill(set, 'mount');
        fill(set, 'desert');
        expect(scatterAutoStamps(set, size, 1, 'color').every((s) => s.kind === 'mount-desert')).toBe(true);
        expect(scatterAutoStamps(set, size, 1, 'ink').every((s) => s.kind === 'mount')).toBe(true);
    });

    it('needs land', () => {
        const set = createMaskSet(768, 512, 3);

        fill(set, 'forest');
        expect(scatterAutoStamps(set, size, 1, 'color')).toEqual([]);
    });

    it('skips thin coastal strips', () => {
        const set = createMaskSet(768, 512, 3);

        fill(set, 'land', 255, (x) => x < 3);
        fill(set, 'forest');
        expect(scatterAutoStamps(set, size, 1, 'color')).toEqual([]);
    });

    it('handles tall scenes', () => {
        const set = createMaskSet(192, 288, 3);

        fill(set, 'land');
        fill(set, 'forest');

        const out = scatterAutoStamps(set, { w: 1024, h: 1536 }, 3, 'color');

        expect(out.length).toBeGreaterThan(0);
        expect(out.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.s))).toBe(true);
        expect(out.every((s) => s.x < 1024 + 10 && s.y < 1536 + 10)).toBe(true);
    });
});

describe('scatterAutoStamps atlas forest edge', () => {
    const sq = (set: MaskSet) => {
        const inBox = (x: number, y: number) => x >= 234 && x < 534 && y >= 106 && y < 406;

        fill(set, 'land');
        fill(set, 'forest', 255, inBox);

        return set;
    };

    const world = () => sq(createMaskSet(768, 512, 3));

    const sceneSize = { w: 1536, h: 1024 };

    const box = { x0: 2 * 234, x1: 2 * 534, y0: 2 * 106, y1: 2 * 406 };

    const inner = (s: { x: number; y: number }, m: number) =>
        s.x > box.x0 + m && s.x < box.x1 - m && s.y > box.y0 + m && s.y < box.y1 - m;

    it('keeps trees at the edge and thins the interior in the painted look', () => {
        const b = scatterAutoStamps(world(), sceneSize, 3, 'color', 1, 'schematic');

        const p = scatterAutoStamps(world(), sceneSize, 3, 'color', 1, 'painted').filter((s) => s.kind === 'tree');

        const innerB = b.filter((s) => inner(s, 40)).length;

        const innerP = p.filter((s) => inner(s, 40)).length;

        // the 0.3..0.7 blur band is ~5 ref px wide, so the edge strip is measured at that width
        const ring = (s: { x: number; y: number }) => inner(s, -5) && !inner(s, 5);

        expect(innerP).toBeLessThanOrEqual(innerB * 0.1);
        expect(p.filter(ring).length).toBeGreaterThanOrEqual(b.filter(ring).length * 0.7);
    });

    it('leaves the schematic look as it was', () => {
        const a = scatterAutoStamps(world(), sceneSize, 3, 'color', 1, 'schematic');

        expect(scatterAutoStamps(world(), sceneSize, 3, 'color', 1)).toEqual(a);
    });
});

describe('scatterAutoStamps atlas mountains and hills', () => {
    const sceneSize = { w: 1536, h: 1024 };

    const strip = () => {
        const set = createMaskSet(768, 512, 7);

        fill(set, 'land');
        fill(set, 'mount', 255, (x, y) => x >= 234 && x < 534 && y >= 226 && y < 256);

        return set;
    };

    it('puts few accents on the ridge axis', () => {
        const b = scatterAutoStamps(strip(), sceneSize, 3, 'color', 1, 'schematic').filter((s) => s.kind === 'mount');

        const p = scatterAutoStamps(strip(), sceneSize, 3, 'color', 1, 'painted').filter((s) => s.kind === 'mount');

        expect(p.length).toBeGreaterThan(0);
        expect(p.length).toBeLessThanOrEqual(b.length / 3);
        expect(p.every((s) => Math.abs(s.y - 482) <= 10)).toBe(true);
    });

    it('scatters hills on a hills patch without mountains and none under mountains', () => {
        const set = createMaskSet(768, 512, 7);

        fill(set, 'land');
        fill(set, 'hills');

        expect(scatterAutoStamps(set, sceneSize, 3, 'color', 1, 'painted').filter((s) => s.cat === 'hill').length).toBeGreaterThanOrEqual(1);

        const both = createMaskSet(768, 512, 7);

        fill(both, 'land');
        fill(both, 'hills');
        fill(both, 'mount');

        expect(scatterAutoStamps(both, sceneSize, 3, 'color', 1, 'painted').some((s) => s.cat === 'hill')).toBe(false);
    });

    it('keeps the snow line above the mountain bulk', () => {
        expect(SNOW_LINE.height).toBeLessThan(1.1);
    });
});
