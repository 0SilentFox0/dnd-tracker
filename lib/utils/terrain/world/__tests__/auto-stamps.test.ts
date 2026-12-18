import { describe, expect, it } from 'vitest';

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
