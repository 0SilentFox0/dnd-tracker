import { WORLD_CHANNELS, type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

/** The world masks addressed by channel name and pixel index. */
export interface ChannelMasks {
    masks: MaskSet;
    read(px: number, c: WorldChannel): number;
    write(px: number, c: WorldChannel, value: number): void;
}

export function channelMasks(masks: MaskSet): ChannelMasks {
    const slots = Object.fromEntries(WORLD_CHANNELS.map((c) => [c, worldSlot(c)])) as Record<
        WorldChannel,
        { mask: number; channel: number }
    >;

    return {
        masks,
        read: (px, c) => masks.data[slots[c].mask][px * 4 + slots[c].channel],
        write: (px, c, value) => {
            const s = slots[c];

            masks.data[s.mask][px * 4 + s.channel] = value;
        },
    };
}
