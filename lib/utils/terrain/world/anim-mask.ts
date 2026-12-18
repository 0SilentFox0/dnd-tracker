import { gaussBlur, landSigma, readChannel } from './blur';

import { ANIM_MASK_MAX_PX, WORLD_BLUR, type WorldScale } from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainStyle } from '@/types/terrain';

const FORMAT_BASE = { color: 200, ink: 100 } as const;

export const WORLD_ANIM_FORMAT = { ...FORMAT_BASE, legacy: 255 } as const;

export interface AnimFormat {
    kind: 'world' | 'legacy';
    style: TerrainStyle;
    worldScale: WorldScale;
}

export function worldAnimMaskPixels(
    set: MaskSet,
    style: TerrainStyle,
    worldScale: WorldScale = 1,
): { w: number; h: number; rgba: Uint8ClampedArray } {
    const scale = Math.min(1, ANIM_MASK_MAX_PX / Math.max(set.w, set.h));

    const w = Math.max(1, Math.round(set.w * scale));

    const h = Math.max(1, Math.round(set.h * scale));

    const land = gaussBlur(
        readChannel(set, 'land'),
        set.w,
        set.h,
        landSigma(WORLD_BLUR.land[1], set, worldScale),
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
            rgba[o + 3] = FORMAT_BASE[style] + worldScale - 1;
        }
    }

    return { w, h, rgba };
}

export function animFormatOf(rgba: Uint8ClampedArray): AnimFormat {
    const a = rgba[3];

    for (const style of ['color', 'ink'] as const) {
        const s = a - FORMAT_BASE[style];

        if (s >= 0 && s <= 3) return { kind: 'world', style, worldScale: (s + 1) as WorldScale };
    }

    return { kind: 'legacy', style: 'color', worldScale: 1 };
}
