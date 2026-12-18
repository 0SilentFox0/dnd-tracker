import { describe, expect, it } from 'vitest';

import { generateWorldDetail } from '@/lib/utils/terrain/generate/world';
import { readChannel } from '@/lib/utils/terrain/world/blur';

describe('world generator hills', () => {
    const { masks } = generateWorldDetail({ seed: 4242, size: { w: 1536, h: 1024 }, style: 'color' });

    const land = readChannel(masks, 'land');

    const hills = readChannel(masks, 'hills');

    const mount = readChannel(masks, 'mount');

    it('writes hills on at least 5% of land', () => {
        let n = 0;

        let l = 0;

        for (let i = 0; i < land.length; i++) {
            if (land[i] > 0) {
                l++;

                if (hills[i] > 0) n++;
            }
        }

        expect(n / l).toBeGreaterThanOrEqual(0.05);
    });

    it('leaves no hills under tall mountains or on water', () => {
        for (let i = 0; i < land.length; i++) {
            if (mount[i] > 200.5 / 255) expect(hills[i]).toBe(0);

            if (land[i] === 0) expect(hills[i]).toBe(0);
        }
    });
});
