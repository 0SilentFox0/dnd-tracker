import { describe, expect, it } from 'vitest';

import { channelAlpha } from '../alpha-mask';
import { ANIM_KIND_LAYERS, maskKeyOf } from '../anim-layers';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';

describe('anim layers', () => {
    it('extracts one channel as white alpha and ignores empty kinds', () => {
        const rgba = new Uint8ClampedArray([200, 10, 0, 255, 0, 0, 0, 255]);

        expect([...channelAlpha(rgba, 1)!]).toEqual([255, 255, 255, 10, 255, 255, 255, 0]);
        expect(channelAlpha(rgba, 2)).toBeNull();
    });

    it('borrows animated floor tiles and keys masks per kind', () => {
        for (const { floorKey } of Object.values(ANIM_KIND_LAYERS))
            expect(FLOOR_MATERIALS.find((f) => f.key === floorKey)?.animation).toBeDefined();

        expect(maskKeyOf('u', 'water')).not.toBe(maskKeyOf('u', 'lava'));
    });
});
