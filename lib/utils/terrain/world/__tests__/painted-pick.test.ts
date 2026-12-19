import { describe, expect, it } from 'vitest';

import { type PickCtx, pickPaintedCategory, WM_NATURE_CATEGORIES } from '../painted-pick';

import { SNOW_LINE } from '@/lib/constants/terrain/atlas';

const ctx = (over: Partial<PickCtx> = {}): PickCtx => ({
    kind: 'tree',
    snow: 0,
    dead: 0,
    mount: 0.6,
    rangeOk: false,
    roll: 0.5,
    desert: 0,
    dense: false,
    ...over,
});

const legacy = Object.fromEntries(
    ['tree', 'pine', 'pine-snow', 'palm', 'tree-dead', 'mountain', 'mountain-snow', 'mountain-range', 'hill'].map((c) => [c, { variants: ['a'] }]),
);

const withWm = { ...legacy, ...Object.fromEntries(WM_NATURE_CATEGORIES.map((c) => [c, { variants: ['w'] }])) };

describe('pickPaintedCategory without wm-*', () => {
    it('keeps the legacy categories', () => {
        expect(pickPaintedCategory(ctx(), legacy)).toBe('tree');
        expect(pickPaintedCategory(ctx({ snow: 0.9 }), legacy)).toBe('pine-snow');
        expect(pickPaintedCategory(ctx({ dead: 0.9 }), legacy)).toBe('tree-dead');
        expect(pickPaintedCategory(ctx({ kind: 'mount' }), legacy)).toBe('mountain');
        expect(pickPaintedCategory(ctx({ kind: 'mount', desert: 0.9 }), legacy)).toBe('mountain');
        expect(pickPaintedCategory(ctx({ dense: true }), legacy)).toBe('tree');
    });

    it('jungle takes palms, steppe takes conifers; a missing palm falls back to tree', () => {
        expect(pickPaintedCategory(ctx({ jungle: 0.9 }), legacy)).toBe('palm');
        expect(pickPaintedCategory(ctx({ steppe: 0.9, roll: 0.1 }), legacy)).toBe('pine');
        expect(pickPaintedCategory(ctx({ jungle: 0.9 }), { ...legacy, palm: undefined })).toBe('tree');
    });
});

describe('pickPaintedCategory with wm-*', () => {
    it('maps every legacy category', () => {
        expect(pickPaintedCategory(ctx(), withWm)).toBe('wm-tree-broadleaf');
        expect(pickPaintedCategory(ctx({ roll: 0.9 }), withWm)).toBe('wm-tree-conifer');
        expect(pickPaintedCategory(ctx({ snow: 0.9 }), withWm)).toBe('wm-tree-conifer-snow');
        expect(pickPaintedCategory(ctx({ jungle: 0.9 }), withWm)).toBe('wm-tree-tropical');
        expect(pickPaintedCategory(ctx({ dead: 0.9 }), withWm)).toBe('wm-tree-dead');
        expect(pickPaintedCategory(ctx({ kind: 'mount' }), withWm)).toBe('wm-mountain');
        expect(pickPaintedCategory(ctx({ kind: 'mount', snow: 0.9 }), withWm)).toBe('wm-mountain-snow');
        expect(pickPaintedCategory(ctx({ kind: 'mount', mount: 0.9, rangeOk: true }), withWm)).toBe('wm-mountain-range');
        expect(pickPaintedCategory(ctx({ kind: 'mount', mount: 0.3 }), withWm)).toBe('wm-hill');
        expect(pickPaintedCategory(ctx({ kind: 'mount', desert: 0.9 }), withWm)).toBe('wm-mountain-desert');
    });

    it('dense forest becomes one clump, conifer where the trees are conifers, never dead ground', () => {
        expect(pickPaintedCategory(ctx({ dense: true }), withWm)).toBe('wm-forest-clump');
        expect(pickPaintedCategory(ctx({ dense: true, snow: 0.9 }), withWm)).toBe('wm-forest-clump-conifer');
        expect(pickPaintedCategory(ctx({ dense: true, dead: 0.9 }), withWm)).toBe('wm-tree-dead');
    });

    it('uses only the wm-* categories that exist', () => {
        const partial = { ...legacy, 'wm-mountain': { variants: ['w'] } };

        expect(pickPaintedCategory(ctx({ kind: 'mount' }), partial)).toBe('wm-mountain');
        expect(pickPaintedCategory(ctx(), partial)).toBe('tree');
        expect(pickPaintedCategory(ctx({ kind: 'mount', snow: 0.9 }), partial)).toBe('mountain-snow');
    });
});

describe('mountain snow by height', () => {
    it('caps a peak above the snow line regardless of the snow mask', () => {
        expect(pickPaintedCategory(ctx({ kind: 'mount', height: SNOW_LINE.height + 0.01 }), legacy)).toBe('mountain-snow');
        expect(pickPaintedCategory(ctx({ kind: 'mount', height: SNOW_LINE.height + 0.01 }), withWm)).toBe('wm-mountain-snow');
        expect(pickPaintedCategory(ctx({ kind: 'mount', snow: 0.9, height: SNOW_LINE.height - SNOW_LINE.snowShift - 0.1 }), legacy)).toBe('mountain');
    });

    it('lowers the line where the snow mask is set', () => {
        expect(pickPaintedCategory(ctx({ kind: 'mount', snow: 1, height: SNOW_LINE.height - 0.1 }), legacy)).toBe('mountain-snow');
    });
});
