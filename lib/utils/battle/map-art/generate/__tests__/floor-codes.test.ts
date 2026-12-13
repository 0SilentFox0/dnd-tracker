import { describe, expect, it } from 'vitest';

import { floorCodes } from '../floor-codes';

import { FLOOR_MATERIALS, isFloorCode } from '@/lib/constants/map-art/materials';

const keysOf = (family: string) =>
    floorCodes(family).map((c) => FLOOR_MATERIALS.find((m) => m.code === c)?.key);

describe('floorCodes', () => {
    it('returns valid codes for a family', () => {
        const codes = floorCodes('grass');

        expect(codes.length).toBeGreaterThan(0);
        expect(codes.every(isFloorCode)).toBe(true);
    });

    it('includes the legacy un-numbered key and numbered variants', () => {
        expect(keysOf('grass')).toEqual(
            expect.arrayContaining(['grass', 'grass-2'])
        );
    });

    it('returns nothing for an unknown family', () => {
        expect(floorCodes('nope')).toEqual([]);
    });

    it('matches the key exactly or with a numeric suffix only', () => {
        expect(keysOf('stone')).not.toContain('stone-wall-fill');
    });

    it('keeps the seamless siblings usable', () => {
        expect(keysOf('ice')).toEqual(['ice-2']);
        expect(keysOf('dirt')).toEqual(['dirt-3']);
        expect(keysOf('ice-2')).toEqual(['ice-2']);
        expect(keysOf('dirt-3')).toEqual(['dirt-3']);
    });

    it.each([
        ['water-deep', 'water-deep-1'],
        ['water-shallow', 'water-shallow-2'],
        ['water-shallow', 'water-shallow-3'],
        ['tall-grass', 'tall-grass-2'],
        ['dirt', 'dirt-2'],
        ['dirt-path', 'dirt-path-3'],
        ['ice', 'ice-1'],
        ['ice', 'ice-3'],
        ['dirt', 'dirt-1'],
        ['mud', 'mud-3'],
        ['snow', 'snow-2'],
        ['gravel', 'gravel-1'],
    ])('skips the non-seamless %s art (%s)', (family, key) => {
        expect(keysOf(family)).not.toContain(key);
        expect(keysOf(family).length).toBeGreaterThan(0);
    });
});
