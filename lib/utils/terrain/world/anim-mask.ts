import { gaussBlur, landSigma, readChannel } from './blur';

import { ANIM_MASK_MAX_PX, WORLD_BLUR, type WorldScale } from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainStyle } from '@/types/terrain';

// 200/100 = land, blizzard, hell; 220/120 = the same plus a bottom half with fog, storm, sandstorm, arcane.
const FORMAT_BASE = { color: 220, ink: 120 } as const;

const FORMAT_BASE_V1 = { color: 200, ink: 100 } as const;

export const WORLD_ANIM_FORMAT = { ...FORMAT_BASE, legacy: 255 } as const;

export interface AnimFormat {
    kind: 'world' | 'legacy';
    style: TerrainStyle;
    worldScale: WorldScale;
    fx2: boolean;
}

export function worldAnimMaskPixels(
    set: MaskSet,
    style: TerrainStyle,
    worldScale: WorldScale = 1,
    riverCover?: (w: number, h: number) => Float32Array,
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

    const rivers = riverCover?.(w, h);

    const blizzard = readChannel(set, 'blizzard');

    const hell = readChannel(set, 'hell');

    const fog = readChannel(set, 'fog');

    const storm = readChannel(set, 'storm');

    const sand = readChannel(set, 'sandstorm');

    const arcane = readChannel(set, 'arcane');

    const half = w * h * 4;

    const rgba = new Uint8ClampedArray(half * 2);

    for (let y = 0; y < h; y++) {
        const sy = Math.min(set.h - 1, Math.floor(y / scale));

        for (let x = 0; x < w; x++) {
            const si = sy * set.w + Math.min(set.w - 1, Math.floor(x / scale));

            const o = (y * w + x) * 4;

            rgba[o] = Math.round(land[si] * (rivers ? 1 - rivers[y * w + x] : 1) * 255);
            rgba[o + 1] = Math.round(blizzard[si] * 255);
            rgba[o + 2] = Math.round(hell[si] * 255);
            rgba[o + 3] = FORMAT_BASE[style] + worldScale - 1;
            rgba[half + o] = Math.round(fog[si] * 255);
            rgba[half + o + 1] = Math.round(storm[si] * 255);
            rgba[half + o + 2] = Math.round(sand[si] * 255);
            rgba[half + o + 3] = Math.round(arcane[si] * 255);
        }
    }

    return { w, h: h * 2, rgba };
}

export function animFormatOf(rgba: Uint8ClampedArray): AnimFormat {
    const a = rgba[3];

    for (const [bases, fx2] of [
        [FORMAT_BASE, true],
        [FORMAT_BASE_V1, false],
    ] as const) {
        for (const style of ['color', 'ink'] as const) {
            const s = a - bases[style];

            if (s >= 0 && s <= 3) return { kind: 'world', style, worldScale: (s + 1) as WorldScale, fx2 };
        }
    }

    return { kind: 'legacy', style: 'color', worldScale: 1, fx2: false };
}
