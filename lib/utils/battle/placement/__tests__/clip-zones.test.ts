import { describe, expect, it } from 'vitest';

import { clipStartZones, withClippedZones } from '../clip-zones';

const grid = { cols: 10, rows: 6 };

describe('clipStartZones', () => {
    it('cuts rectangles to the grid and drops the ones fully outside', () => {
        expect(
            clipStartZones(
                {
                    ally: [{ x: 8, y: 4, w: 5, h: 5 }],
                    enemy: [
                        { x: 10, y: 0, w: 1, h: 1 },
                        { x: 0, y: 6, w: 2, h: 2 },
                    ],
                },
                grid
            )
        ).toEqual({ ally: [{ x: 8, y: 4, w: 2, h: 2 }], enemy: [] });
    });

    it('returns null when nothing survives or nothing is given', () => {
        expect(clipStartZones(undefined, grid)).toBeNull();
        expect(
            clipStartZones(
                { ally: [{ x: 11, y: 0, w: 1, h: 1 }], enemy: [] },
                grid
            )
        ).toBeNull();
    });
});

describe('withClippedZones', () => {
    it('keeps the same reference without zones and removes the key when none survive', () => {
        const plain = { ...grid, background: null, opacity: 1 };

        expect(withClippedZones(plain)).toBe(plain);
        expect(
            withClippedZones({
                ...plain,
                startZones: { ally: [{ x: 20, y: 0, w: 1, h: 1 }], enemy: [] },
            })
        ).toEqual(plain);
    });
});
