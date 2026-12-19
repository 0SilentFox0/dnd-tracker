import { describe, expect, it } from 'vitest';

import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { WORLD_REF_EDGE, worldSlot } from '@/lib/constants/terrain/world-channels';
import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { placeSettlements,SETTLEMENTS } from '@/lib/utils/terrain/generate/world/settlements';
import { worldMaskSet } from '@/lib/utils/terrain/world/scene';
import { rawLandAt, symbolFor } from '@/lib/utils/terrain/world/symbols';

const size = { w: 1536, h: 1024 };

const grid = { w: 16, h: 12 };

const base = (landShare: number, mountainous = false) => {
    const masks = worldMaskSet(size);

    const land = worldSlot('land');

    const mount = worldSlot('mount');

    for (let y = 0; y < masks.h; y++) {
        for (let x = 0; x < masks.w; x++) {
            if (x / masks.w >= landShare) continue;

            masks.data[land.mask][(y * masks.w + x) * 4 + land.channel] = 255;

            if (mountainous && y > masks.h / 2) masks.data[mount.mask][(y * masks.w + x) * 4 + mount.channel] = 255;
        }
    }

    return {
        grid,
        rivers: new Uint8Array(grid.w * grid.h),
        size,
        style: 'color' as const,
        seed: 5,
        worldScale: 1,
        masks,
    };
};

const mainsOf = (input: ReturnType<typeof base>) => placeSettlements(input).filter((s) => s.s === STAMP_CATALOG.color[s.t]?.baseScale);

describe('placeSettlements', () => {
    it('sizes symbols by catalog baseScale shrunk by worldScale', () => {
        const stamps = placeSettlements({ ...base(0.6), worldScale: 3 });

        expect(stamps.length).toBeGreaterThan(0);

        for (const s of stamps) {
            const full = (STAMP_CATALOG.color[s.t]?.baseScale ?? 1) / 3;

            expect([full, SETTLEMENTS.satelliteScale * full]).toContain(s.s);
        }
    });

    it('is deterministic', () => {
        expect(placeSettlements(base(0.6))).toEqual(placeSettlements(base(0.6)));
    });

    it('places everything on land', () => {
        const input = base(0.5);

        for (const s of placeSettlements(input)) expect(rawLandAt(input.masks, size, s)).toBeGreaterThanOrEqual(0.5);
    });

    it('keeps out of mountain cores', () => {
        const input = base(1, true);

        const mount = worldSlot('mount');

        for (const s of placeSettlements(input)) {
            const k = input.masks.w / size.w;

            const i = (Math.floor(s.y * k) * input.masks.w + Math.floor(s.x * k)) * 4 + mount.channel;

            expect(input.masks.data[mount.mask][i]).toBeLessThan(128);
        }
    });

    it('keeps centres at least minDistRef apart', () => {
        const mains = mainsOf(base(1));

        const min = (SETTLEMENTS.minDistRef * size.w) / WORLD_REF_EDGE;

        for (let i = 0; i < mains.length; i++) {
            for (let j = i + 1; j < mains.length; j++) {
                expect(Math.hypot(mains[i].x - mains[j].x, mains[i].y - mains[j].y)).toBeGreaterThanOrEqual(min);
            }
        }
    });

    it('keeps satellites and existing stamps apart too', () => {
        const volcano = { x: size.w / 4, y: size.h / 2 };

        const stamps = placeSettlements({ ...base(1), existing: [volcano] });

        const min = ((SETTLEMENTS.minDistRef * size.w) / WORLD_REF_EDGE) * SETTLEMENTS.satelliteScale * 0.999;

        for (const s of stamps) expect(Math.hypot(s.x - volcano.x, s.y - volcano.y)).toBeGreaterThanOrEqual(min);

        for (let i = 0; i < stamps.length; i++) {
            for (let j = i + 1; j < stamps.length; j++) {
                expect(Math.hypot(stamps[i].x - stamps[j].x, stamps[i].y - stamps[j].y)).toBeGreaterThanOrEqual(min);
            }
        }
    });

    it('scales the count with the land area', () => {
        const expected = (share: number) => share * size.w * size.h * ((WORLD_REF_EDGE / size.w) ** 2) * SETTLEMENTS.perRefPx2;

        for (const share of [0.4, 1]) {
            const n = mainsOf(base(share)).length;

            expect(n).toBeGreaterThan(expected(share) * 0.75);
            expect(n).toBeLessThan(expected(share) * 1.25);
        }
    });

    it('uses only symbols of the settlement mix', () => {
        const allowed = Object.keys(SETTLEMENTS.mix).map((id) => symbolFor('color', id));

        for (const s of placeSettlements(base(1))) expect(allowed).toContain(s.t);
    });
});

describe('generateWorld settlements switch', () => {
    it('adds settlements by default and none with settlements:false', () => {
        const off = generateWorld({ seed: 11, size, style: 'color', extra: { settlements: false } }).scene.stamps.length;

        const on = generateWorld({ seed: 11, size, style: 'color' }).scene.stamps.length;

        expect(on).toBeGreaterThan(off);
    });
});
