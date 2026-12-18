import { gaussBlur, maskSigma, readChannel } from './blur';

import { ANIM_MASK_MAX_PX, WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainStyle } from '@/types/terrain';

export const WORLD_ANIM_FORMAT = { color: 200, ink: 100, legacy: 255 } as const;

export function worldAnimMaskPixels(
    set: MaskSet,
    style: TerrainStyle,
): { w: number; h: number; rgba: Uint8ClampedArray } {
    const scale = Math.min(1, ANIM_MASK_MAX_PX / Math.max(set.w, set.h));

    const w = Math.max(1, Math.round(set.w * scale));

    const h = Math.max(1, Math.round(set.h * scale));

    const land = gaussBlur(
        readChannel(set, 'land'),
        set.w,
        set.h,
        maskSigma(WORLD_BLUR.land[1], set),
    );

    const blizzard = readChannel(set, 'blizzard');

    const hell = readChannel(set, 'hell');

    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
        const sy = Math.min(set.h - 1, Math.floor(y / scale));

        for (let x = 0; x < w; x++) {
            const si = sy * set.w + Math.min(set.w - 1, Math.floor(x / scale));

            const o = (y * w + x) * 4;

            rgba[o] = Math.round(land[si] * 255);
            rgba[o + 1] = Math.round(blizzard[si] * 255);
            rgba[o + 2] = Math.round(hell[si] * 255);
            rgba[o + 3] = WORLD_ANIM_FORMAT[style];
        }
    }

    return { w, h, rgba };
}

export function animFormatOf(rgba: Uint8ClampedArray): 'world-color' | 'world-ink' | 'legacy' {
    if (rgba[3] === WORLD_ANIM_FORMAT.color) {
        return 'world-color';
    }

    return rgba[3] === WORLD_ANIM_FORMAT.ink ? 'world-ink' : 'legacy';
}
