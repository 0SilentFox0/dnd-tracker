import { describe, expect, it } from 'vitest';

import { CARPET_CATEGORIES, type CarpetCtx, type CarpetKind, pickCarpetCategory } from '../carpet-sets';

const cat = (...names: string[]) => Object.fromEntries(names.map((n) => [n, { variants: ['a'] }]));

const ctx = (kind: CarpetKind, over: Partial<CarpetCtx> = {}, weights: Partial<CarpetCtx['weights']> = {}): CarpetCtx => ({
    kind,
    roll: 0.1,
    snow: 0,
    desert: 0,
    weights: { desert: 0, snow: 0, jungle: 0, swamp: 0, steppe: 0, badlands: 0, ash: 0, volcanic: 0, savanna: 0, necrotic: 0, cave: 0, glowmoss: 0, ...weights },
    ...over,
});

describe('pickCarpetCategory', () => {
    it('necrotic ground scatters dead trees, caves scatter rocks and boulders', () => {
        const all = cat('tree', 'tree-dead', 'rock', 'boulder');

        expect(pickCarpetCategory(ctx('necrotic', { roll: 0.1 }), all)).toBe('tree-dead');
        expect(pickCarpetCategory(ctx('necrotic', { roll: 0.9 }), all)).toBeNull();
        expect(pickCarpetCategory(ctx('cave', { roll: 0.1 }), all)).toBe('rock');
        expect(pickCarpetCategory(ctx('cave', { roll: 0.8 }), all)).toBe('boulder');
        expect(CARPET_CATEGORIES).toEqual(expect.arrayContaining(['tree-dead', 'rock', 'boulder']));
    });

    it('swamp and dead ground do not lose their trees when their own categories are missing', () => {
        expect(pickCarpetCategory(ctx('forest', { roll: 0.1 }, { swamp: 0.9 }), cat('tree'))).toBe('tree');
        expect(pickCarpetCategory(ctx('forest', { roll: 0.8 }, { swamp: 0.9 }), cat('tree'))).toBe('tree');
        expect(pickCarpetCategory(ctx('forest', { roll: 0.1 }, { ash: 0.9 }), cat('tree'))).toBe('tree');
    });

    it('picks snowy pines in snow and falls back to pine', () => {
        expect(pickCarpetCategory(ctx('forest', { snow: 0.9 }), cat('pine-snow', 'pine'))).toBe('pine-snow');
        expect(pickCarpetCategory(ctx('forest', { snow: 0.9 }), cat('pine', 'tree'))).toBe('pine');
    });

    it('jungle takes jungle trees, then palms, then trees', () => {
        const j = ctx('forest', {}, { jungle: 0.9 });

        expect(pickCarpetCategory(j, cat('jungle-tree', 'palm', 'tree'))).toBe('jungle-tree');
        expect(pickCarpetCategory(j, cat('palm', 'tree'))).toBe('palm');
        expect(pickCarpetCategory(j, cat('tree'))).toBe('tree');
    });

    it('desert picks dune, rock or cactus by roll and returns null for an empty catalog', () => {
        const full = cat('dune', 'rock', 'cactus');

        expect(pickCarpetCategory(ctx('desert', { roll: 0.3 }), full)).toBe('dune');
        expect(pickCarpetCategory(ctx('desert', { roll: 0.75 }), full)).toBe('rock');
        expect(pickCarpetCategory(ctx('desert', { roll: 0.95 }), full)).toBe('cactus');
        expect(pickCarpetCategory(ctx('desert', { roll: 0.95 }), cat('rock'))).toBeNull();
        expect(pickCarpetCategory(ctx('desert'), {})).toBeNull();
        expect(pickCarpetCategory(ctx('forest'), {})).toBeNull();
    });

    it('enchanted forest takes only broadleaf trees and clumps, falling back to tree', () => {
        const moss = { glowmoss: 0.8 };

        const all = cat('tree', 'pine', 'wm-tree-broadleaf', 'wm-forest-clump');

        expect(pickCarpetCategory(ctx('forest', { roll: 0.3 }, moss), all)).toBe('wm-tree-broadleaf');
        expect(pickCarpetCategory(ctx('forest', { roll: 0.8 }, moss), all)).toBe('wm-forest-clump');
        expect(pickCarpetCategory(ctx('forest', { roll: 0.8 }, moss), cat('tree', 'pine'))).toBe('tree');
        expect(pickCarpetCategory(ctx('forest', { roll: 0.3 }, { glowmoss: 0 }), cat('tree', 'pine'))).toBe('tree');
        expect(pickCarpetCategory(ctx('forest', { roll: 0.8 }, { glowmoss: 0 }), cat('tree', 'pine'))).toBe('pine');
    });

    it('prefers the wm-* twin when the catalog has it', () => {
        expect(pickCarpetCategory(ctx('forest', { roll: 0.1 }), cat('tree', 'wm-tree-broadleaf'))).toBe('wm-tree-broadleaf');
    });

    it('mountains take the snow cap and the desert variant by mask', () => {
        const c = cat('mountain', 'mountain-snow', 'wm-mountain-desert');

        expect(pickCarpetCategory(ctx('mount', { snow: 0.9 }), c)).toBe('mountain-snow');
        expect(pickCarpetCategory(ctx('mount', { desert: 0.9 }), c)).toBe('wm-mountain-desert');
        expect(pickCarpetCategory(ctx('mount'), c)).toBe('mountain');
    });

    it('sparse biomes leave part of the roll range empty', () => {
        expect(pickCarpetCategory(ctx('forest', { roll: 0.9 }, { ash: 1 }), cat('tree-dead'))).toBeNull();
    });

    it('never returns top-view or prop categories', () => {
        const everything = cat('tree-top', 'bush-top', 'cliff', 'ice', 'log', 'crate', 'bridge', 'dock', 'standing-stone', 'ship-wreck', ...CARPET_CATEGORIES);

        const kinds: CarpetKind[] = ['forest', 'mount', 'hills', 'snow', 'desert', 'badlands', 'grass', 'crystal'];

        for (const kind of kinds) {
            for (let r = 0; r < 1; r += 0.05) {
                const out = pickCarpetCategory(ctx(kind, { roll: r }), everything);

                expect(['tree-top', 'bush-top', 'cliff', 'ice', 'log', 'crate', 'bridge', 'dock', 'standing-stone', 'ship-wreck']).not.toContain(out);
            }
        }
    });
});

describe('mount range weight', () => {
    const all = cat('mountain', 'mountain-range');

    it('is plain mountains by default and splits with mountain-range when weighted', () => {
        expect(pickCarpetCategory(ctx('mount', { roll: 0.9 }), all)).toBe('mountain');
        expect(pickCarpetCategory(ctx('mount', { roll: 0.2, rangeWeight: 0.4 }), all)).toBe('mountain-range');
        expect(pickCarpetCategory(ctx('mount', { roll: 0.7, rangeWeight: 0.4 }), all)).toBe('mountain');
        expect(pickCarpetCategory(ctx('mount', { roll: 0.2, rangeWeight: 0.4 }), cat('mountain'))).toBe('mountain');
    });
});

describe('CARPET_CATEGORIES', () => {
    it('covers the table without the excluded categories', () => {
        expect(CARPET_CATEGORIES).toEqual(expect.arrayContaining(['tree', 'pine', 'pine-snow', 'dune', 'cactus', 'mountain', 'hill', 'crystal', 'wm-tree-broadleaf']));
        expect(CARPET_CATEGORIES).not.toContain('tree-top');
        expect(CARPET_CATEGORIES).not.toContain('bush-top');
    });
});
