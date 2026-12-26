import { gaussBlur, landSigma, readChannel } from './blur';

import { SETTLEMENT_ANIM_FORMAT, SETTLEMENT_ANIM_LONG } from '@/lib/constants/terrain/settlement';
import { ANIM_MASK_MAX_PX, WORLD_BLUR, type WorldScale } from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { AtlasTone, TerrainStyle } from '@/types/maps/terrain';

// 200/100 = land, blizzard, hell; 220/120 = the same plus a second section with fog, storm, sandstorm, arcane;
// 240/140 = both plus a third section whose R is the calm-water mask (deep or ice) and +4 on A marks the painted look; its G = 255 marks the bright atlas tone, B = necrotic, A = 255 - glowmoss (old masks: 0 and 255).
// A fourth section (R = desert, G = snow in 16 levels, for sandstorm and blizzard; omitted below 0.5% cover) exists only when the third section's G is 254 (bright) or 1 (inkarnate), whatever the tone; every older mask reads as zero weather.
const FORMAT_BASE = { color: 240, ink: 140 } as const;

const FORMAT_BASE_V2 = { color: 220, ink: 120 } as const;

const PAINTED_BIT = 4;

const FORMAT_BASE_V1 = { color: 200, ink: 100 } as const;

export const WORLD_ANIM_FORMAT = { ...FORMAT_BASE, legacy: 255 } as const;

const WEATHER_MIN_COVER = 0.005;

const q4 = (v: number): number => Math.round(v * 15) * 17;

const coverage = (channel: Float32Array): number => {
    let n = 0;

    for (let i = 0; i < channel.length; i++) if (channel[i] > 0.1) n++;

    return n / channel.length;
};

export interface AnimFormat {
    kind: 'world' | 'settlement' | 'legacy';
    settlementLong?: number;
    style: TerrainStyle;
    worldScale: WorldScale;
    fx2: boolean;
    calm: boolean;
    painted: boolean;
    tone: AtlasTone;
    weather: boolean;
}

export function worldAnimMaskPixels(
    set: MaskSet,
    style: TerrainStyle,
    worldScale: WorldScale = 1,
    riverCover?: (w: number, h: number) => Float32Array,
    painted = false,
    tone: AtlasTone = 'inkarnate',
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

    const deep = readChannel(set, 'deep');

    const ice = readChannel(set, 'ice');

    const necrotic = readChannel(set, 'necrotic');

    const glowmoss = readChannel(set, 'glowmoss');

    const desert = readChannel(set, 'desert');

    const snow = readChannel(set, 'snow');

    const weather = coverage(desert) >= WEATHER_MIN_COVER || coverage(snow) >= WEATHER_MIN_COVER;

    const bright = tone === 'bright';

    const half = w * h * 4;

    const rgba = new Uint8ClampedArray(half * (weather ? 4 : 3));

    for (let y = 0; y < h; y++) {
        const sy = Math.min(set.h - 1, Math.floor(y / scale));

        for (let x = 0; x < w; x++) {
            const si = sy * set.w + Math.min(set.w - 1, Math.floor(x / scale));

            const o = (y * w + x) * 4;

            rgba[o] = Math.round(land[si] * (rivers ? 1 - rivers[y * w + x] : 1) * 255);
            rgba[o + 1] = Math.round(blizzard[si] * 255);
            rgba[o + 2] = Math.round(hell[si] * 255);
            rgba[o + 3] = FORMAT_BASE[style] + worldScale - 1 + (painted ? PAINTED_BIT : 0);
            rgba[half + o] = Math.round(fog[si] * 255);
            rgba[half + o + 1] = Math.round(storm[si] * 255);
            rgba[half + o + 2] = Math.round(sand[si] * 255);
            rgba[half + o + 3] = Math.round(arcane[si] * 255);
            rgba[half * 2 + o] = Math.round(Math.max(deep[si], ice[si]) * 255);
            rgba[half * 2 + o + 1] = bright ? (weather ? 254 : 255) : weather ? 1 : 0;
            rgba[half * 2 + o + 2] = Math.round(necrotic[si] * 255);
            rgba[half * 2 + o + 3] = 255 - Math.round(glowmoss[si] * 255);

            if (weather) {
                rgba[half * 3 + o] = q4(desert[si]);
                rgba[half * 3 + o + 1] = q4(snow[si]);
                rgba[half * 3 + o + 3] = 255;
            }
        }
    }

    return { w, h: h * (weather ? 4 : 3), rgba };
}

export function animFormatOf(rgba: Uint8ClampedArray): AnimFormat {
    const a = rgba[3];

    for (const style of ['color', 'ink'] as const) {
        const code = a - SETTLEMENT_ANIM_FORMAT[style];

        if (code >= 0 && code < SETTLEMENT_ANIM_LONG.length) {
            return { kind: 'settlement', style, worldScale: 1, fx2: false, calm: false, painted: false, tone: 'inkarnate', weather: false, settlementLong: SETTLEMENT_ANIM_LONG[code] };
        }
    }

    for (const [bases, fx2, calm] of [
        [FORMAT_BASE, true, true],
        [FORMAT_BASE_V2, true, false],
        [FORMAT_BASE_V1, false, false],
    ] as const) {
        for (const style of ['color', 'ink'] as const) {
            const s = a - bases[style];

            const range = calm ? 2 * PAINTED_BIT : PAINTED_BIT;

            if (s >= 0 && s < range) {
                const flag = calm ? rgba[Math.floor(rgba.length / 6) * 4 + 1] : 0;

                const tone: AtlasTone = flag === 255 || flag === 254 ? 'bright' : 'inkarnate';

                return { kind: 'world', style, worldScale: ((s % PAINTED_BIT) + 1) as WorldScale, fx2, calm, painted: s >= PAINTED_BIT, tone, weather: flag === 254 || flag === 1 };
            }
        }
    }

    return { kind: 'legacy', style: 'color', worldScale: 1, fx2: false, calm: false, painted: false, tone: 'inkarnate', weather: false };
}
