import type { AutoStamp } from './auto-stamp-types';
import { scatterCarpets } from './carpet-scatter';

import { refScale, WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { type BlurredChannel, createBlurMemo, landSigma, maskSigma, readChannel } from '@/lib/utils/terrain/world/blur';
import type { AtlasTone, StampLook, TerrainStyle } from '@/types/maps/terrain';

export type { AutoStamp, AutoStampKind } from './auto-stamp-types';
export type { PaintedCategory } from './painted-pick';
export { SNOW_LEVEL } from './painted-pick';

export const PAINTED_CATEGORIES: readonly string[] = [
    'tree',
    'pine',
    'pine-snow',
    'palm',
    'tree-dead',
    'mountain',
    'mountain-snow',
    'mountain-range',
    'hill',
];

const TREE_CELL = 10;

const MOUNT_CELL = 26;

export function scatterAutoStamps(
    set: MaskSet,
    size: { w: number; h: number },
    seed: number,
    style: TerrainStyle,
    {
        worldScale = 1,
        look = 'schematic',
        tone = 'inkarnate',
        blurred = createBlurMemo(set),
    }: { worldScale?: number; look?: StampLook; tone?: AtlasTone; blurred?: BlurredChannel } = {},
): AutoStamp[] {
    if (look === 'painted') return scatterCarpets(set, size, seed, style, { worldScale, tone, blurred });

    const { w, h } = set;

    const rs = refScale(size, worldScale);

    const land = blurred('land', landSigma(WORLD_BLUR.land[1], set, worldScale));

    const snow = blurred('snow', maskSigma(WORLD_BLUR.snow, set));

    const desert = blurred('desert', maskSigma(WORLD_BLUR.desert, set));

    const out: AutoStamp[] = [];

    const at = (f: Float32Array, x: number, y: number) => {
        const mx = clamp(Math.floor((x / size.w) * w), 0, w - 1);

        const my = clamp(Math.floor((y / size.h) * h), 0, h - 1);

        return f[my * w + mx];
    };

    const scat = (cellRef: number, mask: Float32Array, mount: boolean) => {
        const cell = cellRef / rs;

        const nx = Math.ceil((size.w * rs) / cellRef);

        const ny = Math.ceil((size.h * rs) / cellRef);

        for (let gy = 0; gy < ny; gy++) {
            for (let gx = 0; gx < nx; gx++) {
                const rng = mulberry32((gx * 73856093) ^ (gy * 19349663) ^ (cellRef * 83492791) ^ seed);

                const x = (gx + rng()) * cell;

                const y = (gy + rng()) * cell;

                const m = at(mask, x, y);

                if (at(land, x, y) < 0.64 || rng() > m * 1.15) continue;

                const v = rng();

                const variant = Math.floor(v * 8);

                if (mount) {
                    const kind = style === 'color' && at(desert, x, y) > 0.5 ? 'mount-desert' : 'mount';

                    out.push({ kind, v: variant, x, y, s: 0.8 + m * 0.6 });
                } else {
                    const kind = at(snow, x, y) > 0.4 || v > 0.8 ? 'pine' : 'tree';

                    out.push({ kind, v: variant, x, y, s: 0.85 + m * 0.35 });
                }
            }
        }
    };

    scat(TREE_CELL, readChannel(set, 'forest'), false);

    scat(MOUNT_CELL, readChannel(set, 'mount'), true);

    return out.sort((a, b) => a.y - b.y);
}
