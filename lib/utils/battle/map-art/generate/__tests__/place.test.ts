import { describe, expect, it } from 'vitest';

import { footprintKeys, makeStamp } from '../place';

import { STAMPS } from '@/lib/constants/map-art/stamps';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';

const dims = { cols: 20, rows: 20, gridType: 'square' as const };

const squares = STAMPS.filter(
    (d) => d.blocks && d.cols === d.blocks.w && d.rows === d.blocks.h
);

describe('stamp placement', () => {
    it('covers the catalog with aligned blocking stamps', () => {
        expect(squares.length).toBeGreaterThan(10);
    });

    it.each(squares.map((d) => [d.id, d] as const))(
        'footprint of %s equals the engine blocked cells',
        (_id, def) => {
            const stamp = makeStamp(def, 3, 4, { id: 'x', rot: 0, flip: false });

            expect(stampCells([stamp], dims).blocked).toEqual(
                new Set(footprintKeys(def, 3, 4))
            );
        }
    );

    it('keeps the footprint of a square stamp rotated by 90 degrees', () => {
        const def = squares.find((d) => d.cols === 2 && d.rows === 2);

        if (!def) throw new Error('no 2x2 stamp');

        const stamp = makeStamp(def, 5, 5, { id: 'x', rot: 90, flip: true });

        expect(stampCells([stamp], dims).blocked).toEqual(
            new Set(footprintKeys(def, 5, 5))
        );
    });
});
