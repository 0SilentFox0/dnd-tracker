import { clamp } from '@/lib/utils/common/clamp';
import { smoothNoise } from '@/lib/utils/terrain/generate/location/geo';
import { type Rng, rrange, type Side } from '@/lib/utils/terrain/generate/location/params';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { Pt } from '@/lib/utils/terrain/paths/spline';
import type { TerrainPath } from '@/types/terrain';

export interface Coast {
    side: Side;
    length: number;
    depthAt(u: number): number;
    inWater(x: number, y: number): boolean;
    /** Land-side point at distance `v` from the edge along the shore coordinate `u`. */
    at(u: number, v: number): { x: number; y: number };
    tangent: number;
}

export function makeCoast(size: { w: number; h: number }, side: Side, rng: Rng): Coast {
    const horizontal = side === 'n' || side === 's';

    const perp = horizontal ? size.h : size.w;

    const length = horizontal ? size.w : size.h;

    const base = perp * rrange(rng, 0.12, 0.2);

    const amp = perp * rrange(rng, 0.03, 0.07);

    const noise = smoothNoise(rng);

    const scale = length / 48;

    const depthAt = (u: number) => base + (noise(u / scale) - 0.5) * 2 * amp;

    const toUV = (x: number, y: number): [number, number] =>
        side === 'n' ? [x, y] : side === 's' ? [x, size.h - y] : side === 'w' ? [y, x] : [y, size.w - x];

    const at = (u: number, v: number) =>
        side === 'n'
            ? { x: u, y: v }
            : side === 's'
              ? { x: u, y: size.h - v }
              : side === 'w'
                ? { x: v, y: u }
                : { x: size.w - v, y: u };

    return {
        side,
        length,
        depthAt,
        inWater: (x, y) => {
            const [u, v] = toUV(x, y);

            return v < depthAt(u);
        },
        at,
        tangent: horizontal ? 0 : Math.PI / 2,
    };
}

export function paintCoast(masks: MaskSet, idx: number, size: { w: number; h: number }, coast: Coast) {
    const mask = masks.data[idx >> 2];

    const ch = idx & 3;

    for (let y = 0; y < masks.h; y++) {
        for (let x = 0; x < masks.w; x++) {
            if (coast.inWater(((x + 0.5) / masks.w) * size.w, ((y + 0.5) / masks.h) * size.h)) {
                mask[(y * masks.w + x) * 4 + ch] = 255;
            }
        }
    }
}

export function makeRiver(size: { w: number; h: number }, rng: Rng, width: number, near?: { x: number; y: number }): TerrainPath {
    const alongY = size.h >= size.w;

    const len = alongY ? size.h : size.w;

    const perp = alongY ? size.w : size.h;

    const start = perp * rrange(rng, 0.2, 0.8);

    const end = near ? (alongY ? near.x : near.y) + perp * rrange(rng, -0.25, 0.25) : perp * rrange(rng, 0.2, 0.8);

    const noise = smoothNoise(rng);

    const n = Math.ceil(len / 24);

    const pts: Pt[] = [];

    for (let i = -1; i <= n + 1; i++) {
        const t = i / n;

        const lateral = start + (end - start) * t + (noise(i / 5) - 0.5) * perp * 0.18;

        const along = t * len;

        const q = clamp(lateral, width, perp - width);

        pts.push(alongY ? [q, along] : [along, q]);
    }

    return { kind: 'river', pts, w: width };
}
