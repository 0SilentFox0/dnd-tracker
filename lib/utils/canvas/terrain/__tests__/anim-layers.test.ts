import { expect, it } from 'vitest';

import { channelAlpha } from '../alpha-mask';

it('extracts one channel as white alpha and ignores empty channels', () => {
    const rgba = new Uint8ClampedArray([200, 10, 0, 255, 0, 0, 0, 255]);

    expect([...channelAlpha(rgba, 1)!]).toEqual([255, 255, 255, 10, 255, 255, 255, 0]);
    expect(channelAlpha(rgba, 2)).toBeNull();
});
