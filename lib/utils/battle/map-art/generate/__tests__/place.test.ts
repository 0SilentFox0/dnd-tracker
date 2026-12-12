import { describe, expect, it } from 'vitest';

import { footprintKeys, makeStamp, type StampRot } from '../place';

import { stampDef,STAMPS } from '@/lib/constants/map-art/stamps';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';

const dims = { cols: 20, rows: 20, gridType: 'square' as const };

const aligned = STAMPS.filter(
    (d) =>
        d.blocks?.shape === 'rect' &&
        d.cols === d.blocks.w &&
        d.rows === d.blocks.h
);

const ROTS: StampRot[] = [0, 90, 180, 270];

describe('stamp placement', () => {
    it('covers the catalog with aligned blocking stamps', () => {
        expect(aligned.length).toBeGreaterThan(15);
    });

    it.each(aligned.flatMap((d) => ROTS.map((rot) => [d.id, rot] as const)))(
        'footprint of %s at rot %i equals the engine blocked cells',
        (id, rot) => {
            const def = stampDef(id);

            if (!def) throw new Error(id);

            for (const flip of [false, true]) {
                const stamp = makeStamp(def, 3, 4, { id: 'x', rot, flip });

                expect(stampCells([stamp], dims).blocked).toEqual(
                    new Set(footprintKeys(def, 3, 4, rot))
                );
            }
        }
    );

    it('swaps columns and rows of a 2x1 stamp turned by 90 degrees', () => {
        const cart = stampDef('cart');

        if (!cart) throw new Error('cart');

        expect(footprintKeys(cart, 3, 4, 0)).toHaveLength(2);
        expect(footprintKeys(cart, 3, 4, 90)).toEqual(['3:4', '3:5']);
    });
});
