import { describe, expect, it } from 'vitest';

import { hasWater, waterField } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement } from '@/types/maps/terrain';

const base = (patch: Partial<Settlement> = {}): Settlement => ({ ...emptySettlement({ w: 1400, h: 1000 }, 'alpha'), ...patch });

const at = (f: NonNullable<ReturnType<typeof waterField>>, x: number, y: number) => (y * f.w + x) * 4;

describe('waterField', () => {
    it('is null without water', () => {
        expect(hasWater(base())).toBe(false);
        expect(waterField(base())).toBeNull();
    });

    it('marks a river along its axis, blurs the bank and carries the flow direction', () => {
        const s = base({
            river: {
                w: 40,
                pts: [
                    [0, 500],
                    [700, 500],
                    [1400, 500],
                ],
            },
        });

        const f = waterField(s)!;

        const axis = at(f, 700, 500);

        const far = at(f, 700, 600);

        expect(f.m[axis]).toBe(255);
        expect(f.m[far]).toBe(0);

        const bank = at(f, 700, 526);

        expect(f.m[bank + 1]).toBeGreaterThan(0);
        expect(f.m[bank + 1]).toBeLessThan(255);
        expect(f.flow[axis]).toBeGreaterThan(128 + 80);
        expect(Math.abs(f.flow[axis + 1] - 128)).toBeLessThan(10);
        expect([f.flow[far], f.flow[far + 1]]).toEqual([128, 128]);
    });

    it('fills a pond around its centroid', () => {
        const s = base({
            ponds: [
                [
                    [600, 400],
                    [800, 400],
                    [800, 600],
                    [600, 600],
                ],
            ],
        });

        const f = waterField(s)!;

        expect(f.m[at(f, 700, 500)]).toBe(255);
        expect(f.m[at(f, 100, 100)]).toBe(0);
    });

    it('uses the extra mask for water the generator did not draw', () => {
        const mask = new Uint8Array(10 * 10).fill(0);

        for (let y = 0; y < 10; y++) for (let x = 5; x < 10; x++) mask[y * 10 + x] = 255;

        const f = waterField(base(), { mask, w: 10, h: 10 })!;

        expect(f.m[at(f, 1200, 500)]).toBe(255);
        expect(f.m[at(f, 100, 500)]).toBe(0);
    });
});
