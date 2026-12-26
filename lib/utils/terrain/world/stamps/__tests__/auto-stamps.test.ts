import { describe, expect, it } from 'vitest';

import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';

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

const SCHEMATIC_HEAD = [
    'mount:3:959.62:0.19:1.400',
    'mount:5:1442.96:0.44:1.400',
    'mount:4:836.25:1.12:1.400',
    'mount:6:907.81:2.32:1.400',
    'mount:6:913.72:2.75:1.400',
    'mount:0:1216.50:4.24:1.400',
    'mount:3:1014.59:6.18:1.400',
    'mount:3:1143.24:7.25:1.400',
    'mount:7:1479.85:7.51:1.400',
    'mount:6:1163.93:7.59:1.400',
    'mount:3:1427.75:10.28:1.400',
    'mount:0:1370.39:12.87:1.400',
    'mount:6:1238.85:13.26:1.400',
    'mount:4:1044.33:13.66:1.400',
    'mount:1:1259.17:13.77:1.400',
    'mount:1:993.52:13.78:1.400',
    'mount:1:783.29:14.66:1.400',
    'mount:7:867.48:16.66:1.400',
    'mount:6:1343.81:17.88:1.400',
    'mount:4:1079.76:18.20:1.400',
];

const forested = () => {
    const set = createMaskSet(768, 512, 3);

    fill(set, 'land');
    fill(set, 'forest');

    return set;
};

describe('scatterAutoStamps world scale', () => {
    it('places about scale squared more stamps for the same masks and scene', () => {
        const base = scatterAutoStamps(forested(), size, 1, 'color', { worldScale: 1 }).length;

        for (const scale of [2, 3] as const) {
            const n = scatterAutoStamps(forested(), size, 1, 'color', { worldScale: scale }).length;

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

describe('scatterAutoStamps schematic look', () => {
    const world = () => {
        const set = createMaskSet(256, 192, 5);

        fill(set, 'land');
        fill(set, 'forest', 255, (x, y) => x < 128 && y > 20);
        fill(set, 'mount', 255, (x, y) => x >= 128 && y < 100);
        fill(set, 'snow', 255, (x) => x > 200);

        return set;
    };

    it('keeps the pre-carpet list', () => {
        const out = scatterAutoStamps(world(), { w: 1536, h: 1024 }, 7, 'color', { worldScale: 1, look: 'schematic' });

        expect(out).toHaveLength(7664);
        expect(out.slice(0, 20).map((a) => `${a.kind}:${a.v}:${a.x.toFixed(2)}:${a.y.toFixed(2)}:${a.s.toFixed(3)}`)).toEqual(SCHEMATIC_HEAD);
        expect(out.every((a) => a.cat === undefined && a.f === undefined)).toBe(true);
    });
});
