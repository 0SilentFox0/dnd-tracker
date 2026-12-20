import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { autoClouds } from '@/lib/utils/terrain/generate/world/clouds';
import { worldAnimMaskPixels } from '@/lib/utils/terrain/world/anim-mask';
import type { ReliefField } from '@/lib/utils/terrain/world/relief';
import { worldMaskSet } from '@/lib/utils/terrain/world/scene';

const W = 200;

const H = 160;

const flat = (peak?: { x: number; y: number }): ReliefField => {
    const data = new Float32Array(W * H);

    if (peak) data[peak.y * W + peak.x] = 1.2;

    return { w: W, h: H, data, max: peak ? 1.2 : 0 };
};

const cloudAt = (set: ReturnType<typeof worldMaskSet>, x: number, y: number): number => {
    const { mask, channel } = worldSlot('cloud');

    return set.data[mask][(y * set.w + x) * 4 + channel];
};

describe('autoClouds', () => {
    // Measured alone: 3.6 s; the 5 s default fails once CPU is shared.
    it('banks the north edge and leaves the south clear', () => {
        const set = worldMaskSet({ w: W, h: H });

        autoClouds(set, flat(), 5);

        for (let x = 0; x < set.w; x += 10) expect(cloudAt(set, x, 0)).toBeGreaterThan(0);

        for (let y = Math.ceil(set.h * 0.2); y < set.h; y++) for (let x = 0; x < set.w; x++) expect(cloudAt(set, x, y)).toBe(0);
    }, 20000);

    it('puffs over a peak above 0.9', () => {
        const set = worldMaskSet({ w: W, h: H });

        autoClouds(set, flat({ x: 100, y: 90 }), 5);

        expect(cloudAt(set, Math.floor(set.w * 0.5), Math.floor(set.h * 0.56))).toBeGreaterThan(0);
        expect(cloudAt(set, Math.floor(set.w * 0.1), Math.floor(set.h * 0.56))).toBe(0);
    });

    it('is deterministic per seed', () => {
        const a = worldMaskSet({ w: W, h: H });

        const b = worldMaskSet({ w: W, h: H });

        autoClouds(a, flat(), 9);
        autoClouds(b, flat(), 9);

        expect(Buffer.from(a.data[worldSlot('cloud').mask]).equals(Buffer.from(b.data[worldSlot('cloud').mask]))).toBe(true);
    });

    it('stays out of the player animation mask', () => {
        const set = worldMaskSet({ w: W, h: H });

        const before = worldAnimMaskPixels(set, 'color').rgba;

        autoClouds(set, flat(), 5);

        expect(Buffer.from(worldAnimMaskPixels(set, 'color').rgba).equals(Buffer.from(before))).toBe(true);
    });
});
