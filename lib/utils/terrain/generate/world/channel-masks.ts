import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

/** One channel of the masks: pixel `px` is `data[px * 4 + at]`. */
export interface ChannelPlane {
    data: Uint8ClampedArray;
    at: number;
}

/** The world masks addressed by channel name. */
export interface ChannelMasks {
    masks: MaskSet;
    plane(c: WorldChannel): ChannelPlane;
}

export function channelMasks(masks: MaskSet): ChannelMasks {
    return {
        masks,
        plane(c) {
            const { mask, channel } = worldSlot(c);

            return { data: masks.data[mask], at: channel };
        },
    };
}
