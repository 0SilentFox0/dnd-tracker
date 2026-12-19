import { describe, expect, it } from 'vitest';

import { isTreeSymbol, snowTreeOf } from '../painted-pick';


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
