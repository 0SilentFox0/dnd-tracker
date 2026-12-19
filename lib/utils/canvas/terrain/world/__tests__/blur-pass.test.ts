import { describe, expect, it } from 'vitest';

import { BLUR_JOBS } from '../blur-pass';

import { WORLD_CHANNELS } from '@/lib/constants/terrain/world-channels';

describe('BLUR_JOBS', () => {
    it('covers every channel and blurs land at three scales', () => {
        expect(new Set(BLUR_JOBS.map((j) => j.channel))).toEqual(new Set(WORLD_CHANNELS));

        const land = BLUR_JOBS.filter((j) => j.channel === 'land');

        expect(land.map((j) => j.protoSigma)).toEqual([1, 9, 32]);
        expect(BLUR_JOBS).toHaveLength(31);
    });

    it('packs the water channels into the water target and lagoon into fx.b', () => {
        const at = (c: string) => BLUR_JOBS.find((j) => j.channel === c);

        expect(['shallow', 'deep', 'ice', 'cursed'].map((c) => at(c)?.target)).toEqual(Array(4).fill('water'));
        expect(at('lagoon')).toMatchObject({ target: 'fx', out: 2, protoSigma: 6 });
    });

    it('packs the five new grounds into biomeC and crystal into fx.a', () => {
        const at = (c: string) => BLUR_JOBS.find((j) => j.channel === c);

        expect(['badlands', 'ash', 'steppe', 'glowmoss'].map((c) => at(c)?.target)).toEqual(Array(4).fill('biomeC'));
        expect(at('crystal')).toMatchObject({ target: 'fx', out: 3 });
    });

    it('packs necrotic and cave into biomeD', () => {
        const at = (c: string) => BLUR_JOBS.find((j) => j.channel === c);

        expect(at('necrotic')).toMatchObject({ target: 'biomeD', out: 0 });
        expect(at('cave')).toMatchObject({ target: 'biomeD', out: 1 });
    });

    it('never writes the same target channel twice', () => {
        const pairs = BLUR_JOBS.map((j) => `${j.target}.${j.out}`);

        expect(new Set(pairs).size).toBe(pairs.length);
    });

    it('packs the four new effects into fx2', () => {
        const at = (c: string) => BLUR_JOBS.find((j) => j.channel === c);

        expect(['fog', 'storm', 'sandstorm', 'arcane'].map((c) => at(c)?.target)).toEqual(['fx2', 'fx2', 'fx2', 'fx2']);
        expect(['fog', 'storm', 'sandstorm', 'arcane'].map((c) => at(c)?.out)).toEqual([0, 1, 2, 3]);
    });
});

describe('relief0 target', () => {
    it('packs hills and cloud into relief0.rg', () => {
        const at = (c: string) => BLUR_JOBS.find((j) => j.channel === c);

        expect(at('hills')).toMatchObject({ target: 'relief0', out: 0, protoSigma: 6 });
        expect(at('cloud')).toMatchObject({ target: 'relief0', out: 1, protoSigma: 12 });
    });
});
