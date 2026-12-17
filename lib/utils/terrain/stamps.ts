import { STAMP_CATALOG, STAMP_REF_SIZE, stampVariants } from '@/lib/constants/terrain/stamps';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32, randInt } from '@/lib/utils/common/rng';
import type { StampType, TerrainStamp, TerrainStyle } from '@/types/terrain';

export interface ScatterInput {
    style: TerrainStyle;
    type: StampType;
    center: { x: number; y: number };
    radius: number;
    density: number;
    existing: TerrainStamp[];
    seed: number;
    minGap: number;
    /** Scene size in px; catalog footprints are fractions of its long side. */
    size: { w: number; h: number };
}

const MAX_ATTEMPTS = 200;

export function scatterStamps(input: ScatterInput): TerrainStamp[] {
    const variants = stampVariants(input.style, input.type);

    if (variants.length === 0) {
        return [];
    }

    const cat = STAMP_CATALOG[input.style][input.type];

    const footprint = cat.footprint * Math.max(input.size.w, input.size.h);

    const gap = input.minGap * footprint;

    const rnd = mulberry32(input.seed);

    const attempts = clamp(
        Math.round(input.density * Math.PI * (input.radius / footprint) ** 2),
        1,
        MAX_ATTEMPTS,
    );

    const placed: TerrainStamp[] = [];

    const all = [...input.existing];

    for (let i = 0; i < attempts; i++) {
        const angle = rnd() * Math.PI * 2;

        const dist = Math.sqrt(rnd()) * input.radius;

        const x = input.center.x + Math.cos(angle) * dist;

        const y = input.center.y + Math.sin(angle) * dist;

        const v = randInt(rnd, variants.length);

        const s = cat.baseScale * (0.8 + rnd() * 0.4);

        const flip = rnd() < 0.5;

        const hue = Math.round((rnd() * 2 - 1) * 8);

        if (all.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) {
            continue;
        }

        const stamp: TerrainStamp = { t: input.type, v, x, y, s, r: 0, hue };

        if (flip) {
            stamp.f = true;
        }

        placed.push(stamp);
        all.push(stamp);
    }

    return placed;
}

/** Drawn size in scene px: `baseScale` is defined for a scene whose long side is STAMP_REF_SIZE. */
export function stampDrawSize(
    image: { w: number; h: number },
    s: number,
    size: { w: number; h: number }
): { w: number; h: number } {
    const k = (s * Math.max(size.w, size.h)) / STAMP_REF_SIZE;

    return { w: image.w * k, h: image.h * k };
}
