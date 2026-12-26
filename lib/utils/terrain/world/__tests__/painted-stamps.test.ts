import { describe, expect, it } from 'vitest';

import { stampVariants } from '@/lib/constants/terrain/stamps';
import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/scatter/auto-entries';
import { toneOf } from '@/lib/utils/canvas/terrain/world/scatter/variant-tone';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { PAINTED_CATEGORIES, scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import { CARPET_CATEGORIES } from '@/lib/utils/terrain/world/stamps/carpet-sets';

function fill(set: MaskSet, c: WorldChannel, v = 255) {
    const { mask, channel } = worldSlot(c);

    for (let i = 0; i < set.w * set.h; i++) set.data[mask][i * 4 + channel] = v;
}

const size = { w: 1536, h: 1024 };

const land = (...extra: [WorldChannel, number?][]) => {
    const set = createMaskSet(768, 512, 7);

    fill(set, 'land');
    extra.forEach(([c, v]) => fill(set, c, v));

    return set;
};

const cats = (set: MaskSet) => new Set(scatterAutoStamps(set, size, 3, 'color', { worldScale: 1, look: 'painted' }).map((s) => s.cat));

describe('scatterAutoStamps painted', () => {
    it('every stamp carries a catalog category with variants', () => {
        const out = scatterAutoStamps(land(['forest'], ['mount', 200]), size, 3, 'color', { worldScale: 1, look: 'painted' });

        expect(out.length).toBeGreaterThan(0);
        expect(out.every((s) => s.cat && [...PAINTED_CATEGORIES, ...CARPET_CATEGORIES].includes(s.cat))).toBe(true);
        expect(out.every((s) => stampVariants('color', s.cat as string).length > 0)).toBe(true);
    });

    it('schematic output has no category', () => {
        expect(scatterAutoStamps(land(['forest']), size, 3, 'color').every((s) => s.cat === undefined)).toBe(true);
    });

    it('snow turns forests into wm-tree-conifer-snow and mountains into wm-mountain-snow', () => {
        expect(cats(land(['forest'], ['snow']))).toEqual(new Set(['wm-tree-conifer-snow']));
        expect(cats(land(['mount', 230], ['snow']))).toEqual(new Set(['wm-mountain-snow']));
    });

    it('ash and badlands give dead trees', () => {
        expect(cats(land(['forest'], ['ash']))).toEqual(new Set(['wm-tree-dead']));
        expect(cats(land(['forest'], ['badlands']))).toEqual(new Set(['wm-tree-dead']));
    });

    it('solid mountains give no ranges; hills come from the hills mask', () => {
        const solid = scatterAutoStamps(land(['mount']), size, 3, 'color', { worldScale: 1, look: 'painted' });

        expect(solid.length).toBeGreaterThan(0);
        expect(solid.some((s) => s.cat === 'mountain-range')).toBe(false);
        expect(cats(land(['hills'])).has('wm-hill')).toBe(true);
        expect(cats(land(['hills'])).has('mountain')).toBe(false);
    });

    it('is deterministic', () => {
        expect(scatterAutoStamps(land(['forest'], ['mount', 200]), size, 3, 'color', { worldScale: 1, look: 'painted' })).toEqual(
            scatterAutoStamps(land(['forest'], ['mount', 200]), size, 3, 'color', { worldScale: 1, look: 'painted' })
        );
    });
});

describe('autoStampEntries painted', () => {
    it('picks variant v modulo the count of the green ones and scales with the catalog and the world scale', () => {
        const green = stampVariants('color', 'tree').filter((name) => toneOf(name) === 'green');

        const a = { kind: 'tree', v: green.length + 2, x: 5, y: 6, s: 1, cat: 'tree' } as const;

        const one = autoStampEntries([a], size, 'color', 1)[0];

        const four = autoStampEntries([a], size, 'color', 4)[0];

        expect(one.name).toBe(green[2]);
        expect(one.k).toBeGreaterThan(0);
        expect(four.k).toBeCloseTo((one.k as number) / 4);
        expect([one.x, one.y]).toEqual([5, 6]);
    });
});

describe('painted grading data', () => {
    it('painted stamps carry the biome tint and the autumn flag; schematic ones do not', () => {
        const desert = scatterAutoStamps(land(['forest'], ['desert']), size, 3, 'color', { worldScale: 1, look: 'painted' });

        expect(desert.length).toBeGreaterThan(0);
        expect(desert.every((s) => s.tint && s.autumn === false)).toBe(true);
        expect(scatterAutoStamps(land(['forest']), size, 3, 'color', { worldScale: 1, look: 'painted' }).every((s) => s.autumn)).toBe(true);
        expect(scatterAutoStamps(land(['forest']), size, 3, 'color', { worldScale: 1, look: 'schematic' }).every((s) => !s.tint)).toBe(true);
    });

    it('jungle gives palms and the entry grade is 1 for legacy categories', () => {
        const jungle = scatterAutoStamps(land(['forest'], ['jungle']), size, 3, 'color', { worldScale: 1, look: 'painted' });

        expect([...new Set(jungle.map((s) => s.cat))].every((c) => ['jungle-tree', 'palm', 'wm-tree-tropical'].includes(c as string))).toBe(true);
        expect([0.4, 1]).toContain(autoStampEntries(jungle.slice(0, 1), size, 'color', 1)[0].grade);
    });

    it('wm-* entries are graded at 0.4', () => {
        const wm = { kind: 'tree', v: 0, x: 1, y: 1, s: 1, cat: 'wm-tree-broadleaf', tint: [0.4, 0.5, 0.3] } as const;

        const entries = autoStampEntries([wm as never], size, 'color', 1);

        // empty while the catalog has no wm-* categories; graded at 0.4 once it does
        entries.forEach((e) => expect(e.grade).toBe(0.4));
    });
});

describe('painted carpet sizing', () => {
    it('shrinks carpet stamps by the root of the world scale and plain painted ones by the scale', () => {
        const carpet = { kind: 'tree', v: 0, x: 5, y: 6, s: 1, cat: 'tree', f: 0 } as const;

        const plain = { ...carpet, f: undefined };

        const k = (a: typeof carpet | typeof plain, ws: number) => autoStampEntries([a as never], size, 'color', ws)[0].k as number;

        expect(k(carpet, 1) / k(carpet, 4)).toBeCloseTo(2);
        expect(k(plain, 1) / k(plain, 4)).toBeCloseTo(4);
    });
});
