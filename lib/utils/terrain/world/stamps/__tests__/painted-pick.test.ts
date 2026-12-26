import { describe, expect, it } from 'vitest';

import { desertMountOf, isTreeSymbol, snowTreeOf } from '../painted-pick';


describe('snow trees', () => {
    it('recognises hand trees, not snow ones', () => {
        for (const t of ['tree', 'pine', 'wm-tree-broadleaf', 'wm-forest-clump-conifer']) expect(isTreeSymbol(t)).toBe(true);

        for (const t of ['pine-snow', 'wm-tree-conifer-snow', 'mountain', 'castle']) expect(isTreeSymbol(t)).toBe(false);
    });

    it('prefers the map-styled snow conifer and wraps the variant', () => {
        expect(snowTreeOf({ t: 'tree', v: 5 }, (c) => (c === 'wm-tree-conifer-snow' ? ['a', 'b'] : ['x']))).toEqual({ t: 'wm-tree-conifer-snow', v: 1 });
        expect(snowTreeOf({ t: 'tree', v: 5 }, (c) => (c === 'pine-snow' ? ['x', 'y', 'z'] : []))).toEqual({ t: 'pine-snow', v: 2 });
        expect(snowTreeOf({ t: 'tree', v: 5 }, () => [])).toEqual({ t: 'tree', v: 5 });
    });
});

describe('desert mountains', () => {
    it('swaps plain mountains to the desert variant, wrapping the index, and leaves others', () => {
        const vs = (c: string) => (c === 'wm-mountain-desert' ? ['a', 'b'] : []);

        expect(desertMountOf({ t: 'mountain', v: 3 }, vs)).toEqual({ t: 'wm-mountain-desert', v: 1 });
        expect(desertMountOf({ t: 'wm-mountain-range', v: 2 }, vs)).toEqual({ t: 'wm-mountain-desert', v: 0 });
        expect(desertMountOf({ t: 'castle', v: 3 }, vs)).toEqual({ t: 'castle', v: 3 });
        expect(desertMountOf({ t: 'mountain', v: 3 }, () => [])).toEqual({ t: 'mountain', v: 3 });
    });
});
