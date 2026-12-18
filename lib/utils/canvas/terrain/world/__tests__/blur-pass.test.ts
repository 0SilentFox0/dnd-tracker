import { describe, expect, it } from 'vitest';

import { BLUR_JOBS } from '../blur-pass';

import { WORLD_CHANNELS } from '@/lib/constants/terrain/world-channels';

describe('BLUR_JOBS', () => {
    it('covers every channel and blurs land at three scales', () => {
        expect(new Set(BLUR_JOBS.map((j) => j.channel))).toEqual(new Set(WORLD_CHANNELS));

        const land = BLUR_JOBS.filter((j) => j.channel === 'land');

        expect(land.map((j) => j.protoSigma)).toEqual([1, 9, 32]);
        expect(BLUR_JOBS).toHaveLength(13);
    });

    it('never writes the same target channel twice', () => {
        const pairs = BLUR_JOBS.map((j) => `${j.target}.${j.out}`);

        expect(new Set(pairs).size).toBe(pairs.length);
    });
});
