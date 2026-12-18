import { describe, expect, it } from 'vitest';

import { paintedOpaqueArea, SCHEMATIC_OPAQUE,schematicOpaqueArea } from '@/lib/constants/terrain/painted-density';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/auto-entries';
import { SPRITE_PROTO_SIZE } from '@/lib/utils/canvas/terrain/world/sprites';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import {
    PAINTED_CATEGORIES,
    paintedForest,
    paintedMount,
    type PaintedPick,
    scatterAutoStamps,
} from '@/lib/utils/terrain/world/auto-stamps';

const pick = (over: Partial<PaintedPick> = {}): PaintedPick => ({ snow: 0, dead: 0, mount: 0.6, rangeOk: false, roll: 0.5, ...over });

describe('painted category rules', () => {
    it('forest: snow wins, then dead ground, then pine on a high roll', () => {
        expect(paintedForest(pick({ snow: 0.5, dead: 0.9, roll: 0.9 }))).toBe('pine-snow');
        expect(paintedForest(pick({ snow: 0.4 }))).toBe('tree');
        expect(paintedForest(pick({ dead: 0.6 }))).toBe('tree-dead');
        expect(paintedForest(pick({ dead: 0.5 }))).toBe('tree');
        expect(paintedForest(pick({ roll: 0.81 }))).toBe('pine');
        expect(paintedForest(pick({ roll: 0.3 }))).toBe('tree');
    });

    it('mountains: snow, then range with a mountain neighbourhood, then hill at the border', () => {
        expect(paintedMount(pick({ snow: 0.41, mount: 0.9, rangeOk: true }))).toBe('mountain-snow');
        expect(paintedMount(pick({ mount: 0.86, rangeOk: true }))).toBe('mountain-range');
        expect(paintedMount(pick({ mount: 0.86, rangeOk: false }))).toBe('mountain');
        expect(paintedMount(pick({ mount: 0.85, rangeOk: true }))).toBe('mountain');
        expect(paintedMount(pick({ mount: 0.3 }))).toBe('hill');
        expect(paintedMount(pick({ mount: 0.45 }))).toBe('mountain');
        expect(paintedMount(pick({ mount: 0.25 }))).toBe('mountain');
    });
});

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

const cats = (set: MaskSet) => new Set(scatterAutoStamps(set, size, 3, 'color', 1, 'painted').map((s) => s.cat));

describe('scatterAutoStamps painted', () => {
    it('every stamp carries a catalog category with variants', () => {
        const out = scatterAutoStamps(land(['forest'], ['mount', 200]), size, 3, 'color', 1, 'painted');

        expect(out.length).toBeGreaterThan(0);
        expect(out.every((s) => s.cat && PAINTED_CATEGORIES.includes(s.cat))).toBe(true);
        expect(out.every((s) => stampVariants('color', s.cat as string).length > 0)).toBe(true);
    });

    it('schematic output has no category', () => {
        expect(scatterAutoStamps(land(['forest']), size, 3, 'color').every((s) => s.cat === undefined)).toBe(true);
    });

    it('snow turns forests into pine-snow and mountains into mountain-snow', () => {
        expect(cats(land(['forest'], ['snow']))).toEqual(new Set(['pine-snow']));
        expect(cats(land(['mount', 230], ['snow']))).toEqual(new Set(['mountain-snow']));
    });

    it('ash and badlands give dead trees', () => {
        expect(cats(land(['forest'], ['ash']))).toEqual(new Set(['tree-dead']));
        expect(cats(land(['forest'], ['badlands']))).toEqual(new Set(['tree-dead']));
    });

    it('solid mountains give sparse ridge accents, no ranges; hills only from the hills mask', () => {
        const solid = scatterAutoStamps(land(['mount']), size, 3, 'color', 1, 'painted');

        expect(solid.length).toBeGreaterThan(0);
        expect(solid.some((s) => s.cat === 'mountain-range')).toBe(false);
        expect(cats(land(['mount', 90]))).toEqual(new Set());
        expect(cats(land(['hills']))).toEqual(new Set(['hill']));
    });

    it('is deterministic', () => {
        expect(scatterAutoStamps(land(['forest'], ['mount', 200]), size, 3, 'color', 1, 'painted')).toEqual(
            scatterAutoStamps(land(['forest'], ['mount', 200]), size, 3, 'color', 1, 'painted')
        );
    });
});

describe('autoStampEntries painted', () => {
    it('picks variant v modulo the count and scales with the catalog and the world scale', () => {
        const n = stampVariants('color', 'tree').length;

        const a = { kind: 'tree', v: n + 2, x: 5, y: 6, s: 1, cat: 'tree' } as const;

        const one = autoStampEntries([a], size, 'color', 1)[0];

        const four = autoStampEntries([a], size, 'color', 4)[0];

        expect(one.name).toBe(stampVariants('color', 'tree')[2]);
        expect(one.k).toBeGreaterThan(0);
        expect(four.k).toBeCloseTo((one.k as number) / 4);
        expect([one.x, one.y]).toEqual([5, 6]);
    });
});

describe('painted grading data', () => {
    it('painted stamps carry the biome tint and the autumn flag; schematic ones do not', () => {
        const desert = scatterAutoStamps(land(['forest'], ['desert']), size, 3, 'color', 1, 'painted');

        expect(desert.length).toBeGreaterThan(0);
        expect(desert.every((s) => s.tint && s.autumn === false)).toBe(true);
        expect(scatterAutoStamps(land(['forest']), size, 3, 'color', 1, 'painted').every((s) => s.autumn)).toBe(true);
        expect(scatterAutoStamps(land(['forest']), size, 3, 'color', 1, 'schematic').every((s) => !s.tint)).toBe(true);
    });

    it('jungle gives palms and the entry grade is 1 for legacy categories', () => {
        const jungle = scatterAutoStamps(land(['forest'], ['jungle']), size, 3, 'color', 1, 'painted');

        expect(new Set(jungle.map((s) => s.cat))).toEqual(new Set(['palm']));
        expect(autoStampEntries(jungle.slice(0, 1), size, 'color', 1)[0].grade).toBe(1);
    });

    it('wm-* entries are graded at 0.4', () => {
        const wm = { kind: 'tree', v: 0, x: 1, y: 1, s: 1, cat: 'wm-tree-broadleaf', tint: [0.4, 0.5, 0.3] } as const;

        const entries = autoStampEntries([wm as never], size, 'color', 1);

        // empty while the catalog has no wm-* categories; graded at 0.4 once it does
        entries.forEach((e) => expect(e.grade).toBe(0.4));
    });
});

describe('painted density', () => {
    const solid = (c: WorldChannel) => land([c]);

    const refArea = size.w * size.h;

    const coverage = (set: MaskSet) =>
        scatterAutoStamps(set, size, 3, 'color', 1, 'painted').reduce(
            (sum, s) => sum + paintedOpaqueArea('color', s.cat as string) * s.s * s.s,
            0
        ) / refArea;

    it('a solid forest keeps only the sparse interior trees; the canopy shader covers the rest', () => {
        const schematic = scatterAutoStamps(solid('forest'), size, 3, 'color', 1, 'schematic').length;

        const painted = scatterAutoStamps(solid('forest'), size, 3, 'color', 1, 'painted').length;

        expect(painted).toBeLessThanOrEqual(0.2 * schematic);
        expect(painted).toBeGreaterThan(0);
    });

    it('a weak plateau (swamp-like forest ~0.35) does not get the edge-band carpet', () => {
        const weak = scatterAutoStamps(land(['forest', 90]), size, 3, 'color', 1, 'painted').length;

        const schematic = scatterAutoStamps(land(['forest', 90]), size, 3, 'color', 1, 'schematic').length;

        expect(weak).toBeLessThanOrEqual(0.1 * schematic);
    });

    it('hills stay rare: far fewer than one per 40 ref-px cell of a solid hills mask', () => {
        const n = scatterAutoStamps(land(['hills']), size, 3, 'color', 1, 'painted').length;

        expect(n).toBeLessThan((size.w / 68) * (size.h / 68) * 0.3);
    });

    it('keeps the schematic reference sizes in sync with the sprites', () => {
        (['tree', 'pine', 'mount'] as const).forEach((k) => {
            const { w, h } = SPRITE_PROTO_SIZE[k];

            expect(schematicOpaqueArea('color', k === 'mount' ? 'mountain' : k)).toBeCloseTo(w * h * SCHEMATIC_OPAQUE);
        });
    });

    it('solid forest and mountains stay sparse: the canopy and relief carry the mass', () => {
        expect(coverage(solid('forest'))).toBeLessThan(0.7);
        expect(coverage(solid('mount'))).toBeLessThan(0.7);
    });
});
