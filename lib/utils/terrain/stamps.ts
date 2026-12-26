import { STAMP_CATALOG, STAMP_REF_SIZE, stampVariants } from '@/lib/constants/terrain/stamps';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32, randInt } from '@/lib/utils/common/rng';
import type { StampType, TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

export interface ScatterInput {
    style: TerrainStyle;
    type: StampType;
    center: { x: number; y: number };
    radius: number;
    density: number;
    /** What already stands there; an index is worth making when several sprays follow each other. */
    existing: readonly TerrainStamp[] | StampIndex;
    seed: number;
    minGap: number;
    /** Scene size in px; catalog footprints are fractions of its long side. */
    size: { w: number; h: number };
}

const MAX_ATTEMPTS = 200;

type Spot = Pick<TerrainStamp, 'x' | 'y'>;

export interface StampIndex {
    add(stamps: readonly Spot[]): void;
    /** Whether anything stands closer to the point than `gap`. */
    crowded(x: number, y: number, gap: number): boolean;
}

/** Stamps by place, in cells of the gap asked for, so a spray does not walk the whole map. */
export function createStampIndex(stamps: readonly Spot[]): StampIndex {
    const all = [...stamps];

    let cell = 0;

    let cells = new Map<number, Map<number, Spot[]>>();

    const put = (s: Spot) => {
        const cx = Math.floor(s.x / cell);

        const cy = Math.floor(s.y / cell);

        const column = cells.get(cx) ?? new Map<number, Spot[]>();

        const list = column.get(cy);

        if (list) list.push(s);
        else column.set(cy, [s]);

        cells.set(cx, column);
    };

    return {
        add(added) {
            for (const s of added) {
                all.push(s);

                if (cell > 0) put(s);
            }
        },
        crowded(x, y, gap) {
            if (!(gap > 0)) return false;

            if (gap > cell || gap < cell / 4) {
                // a little wider than the gap: rounding never hides a neighbour two cells away
                cell = gap * 1.001;
                cells = new Map();
                all.forEach(put);
            }

            const cx = Math.floor(x / cell);

            const cy = Math.floor(y / cell);

            for (let i = cx - 1; i <= cx + 1; i++) {
                const column = cells.get(i);

                if (!column) continue;

                for (let j = cy - 1; j <= cy + 1; j++)
                    if (column.get(j)?.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) return true;
            }

            return false;
        },
    };
}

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

    const index = 'crowded' in input.existing ? input.existing : createStampIndex(input.existing);

    for (let i = 0; i < attempts; i++) {
        const angle = rnd() * Math.PI * 2;

        const dist = Math.sqrt(rnd()) * input.radius;

        const x = input.center.x + Math.cos(angle) * dist;

        const y = input.center.y + Math.sin(angle) * dist;

        const v = randInt(rnd, variants.length);

        const s = cat.baseScale * (0.8 + rnd() * 0.4);

        const flip = rnd() < 0.5;

        const hue = Math.round((rnd() * 2 - 1) * 8);

        if (index.crowded(x, y, gap) || placed.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) {
            continue;
        }

        const stamp: TerrainStamp = { t: input.type, v, x, y, s, r: 0, hue };

        if (flip) {
            stamp.f = true;
        }

        placed.push(stamp);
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
