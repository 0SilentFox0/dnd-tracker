import { STAMP_CATALOG, stampVariants } from '@/lib/constants/terrain/stamps';
import { WORLD_REF_EDGE, worldSlot } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';
import { type Grid } from '@/lib/utils/terrain/generate/world/heightmap';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { rawLandAt, symbolFor } from '@/lib/utils/terrain/world/symbols';
import type { TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

export const SETTLEMENTS = {
    perRefPx2: 1 / (140 * 140),
    minDistRef: 70,
    mix: { village: 0.55, town: 0.2, tower: 0.1, castle: 0.07, city: 0.05, ruins: 0.03 },
    satellites: [0, 2],
    satelliteScale: 0.6,
    satelliteReach: 1.2,
} as const;

const MAX_SETTLEMENTS = 400;

const ATTEMPTS_PER_SETTLEMENT = 30;

const LAND_MIN = 0.5;

const HIGH_GROUND = 128;

const SATELLITE_KIND = 'village';

interface Input {
    grid: Grid;
    rivers: Uint8Array | Float32Array;
    size: { w: number; h: number };
    style: TerrainStyle;
    seed: number;
    worldScale: number;
    masks: MaskSet;
    existing?: ReadonlyArray<{ x: number; y: number }>;
}

const channelAt = (masks: MaskSet, size: Input['size'], channel: 'mount' | 'snow', x: number, y: number): number => {
    const slot = worldSlot(channel);

    const k = masks.w / size.w;

    const px = Math.floor(x * k);

    const py = Math.floor(y * k);

    if (px < 0 || py < 0 || px >= masks.w || py >= masks.h) return 0;

    return masks.data[slot.mask][(py * masks.w + px) * 4 + slot.channel];
};

function landFraction(masks: MaskSet): number {
    const slot = worldSlot('land');

    const data = masks.data[slot.mask];

    let n = 0;

    for (let i = 0; i < masks.w * masks.h; i++) if (data[i * 4 + slot.channel] >= LAND_MIN * 255) n++;

    return n / (masks.w * masks.h);
}

/** Dry land below the snow and the mountains, off the rivers. */
function lowland({ grid, rivers, size, masks }: Input) {
    const riverAt = (x: number, y: number): boolean => {
        const gx = clamp(Math.floor((x / size.w) * grid.w), 0, grid.w - 1);

        const gy = clamp(Math.floor((y / size.h) * grid.h), 0, grid.h - 1);

        return rivers[gy * grid.w + gx] > 0;
    };

    return (x: number, y: number): boolean =>
        rawLandAt(masks, size, { x, y }) >= LAND_MIN &&
        channelAt(masks, size, 'mount', x, y) < HIGH_GROUND &&
        channelAt(masks, size, 'snow', x, y) < HIGH_GROUND &&
        !riverAt(x, y);
}

/** Points on a grid of `cell`; a radius of up to `cell` needs only the neighbouring squares. */
function createSpacing(width: number, cell: number) {
    const cols = Math.ceil(width / cell) + 1;

    const buckets = new Map<number, Array<{ x: number; y: number }>>();

    return {
        near: (x: number, y: number, radius: number): boolean => {
            const cx = Math.floor(x / cell);

            const cy = Math.floor(y / cell);

            for (let gy = cy - 1; gy <= cy + 1; gy++) {
                for (let gx = cx - 1; gx <= cx + 1; gx++) {
                    for (const p of buckets.get(gy * cols + gx) ?? []) if (Math.hypot(p.x - x, p.y - y) < radius) return true;
                }
            }

            return false;
        },
        add: (x: number, y: number) => {
            const key = Math.floor(y / cell) * cols + Math.floor(x / cell);

            const bucket = buckets.get(key) ?? [];

            bucket.push({ x, y });

            buckets.set(key, bucket);
        },
    };
}

/** Settlement clusters (a centre plus 0-2 satellite villages) on lowland; main symbols keep s = 1, satellites are smaller. */
export function placeSettlements(input: Input): TerrainStamp[] {
    const { size, style, masks } = input;

    const rnd = mulberry32(input.seed + 4242);

    const refK = (WORLD_REF_EDGE * input.worldScale) / Math.max(size.w, size.h, 1);

    const landArea = landFraction(masks) * size.w * size.h * refK * refK;

    const target = Math.min(MAX_SETTLEMENTS, Math.round(landArea * SETTLEMENTS.perRefPx2));

    const kinds = Object.entries(SETTLEMENTS.mix)
        .map(([id, w]) => ({ type: symbolFor(style, id), w }))
        .filter((k) => stampVariants(style, k.type).length > 0);

    if (target === 0 || kinds.length === 0) return [];

    const total = kinds.reduce((s, k) => s + k.w, 0);

    const pickKind = (): string => {
        let r = rnd() * total;

        for (const k of kinds) {
            r -= k.w;

            if (r <= 0) return k.type;
        }

        return kinds[kinds.length - 1].type;
    };

    const minDist = SETTLEMENTS.minDistRef / refK;

    // explicit stamps take the catalog scale (defined at x1) and do not shrink with worldScale by themselves
    const sizeOf = (type: string): number => (STAMP_CATALOG[style][type]?.baseScale ?? 1) / input.worldScale;

    const taken = createSpacing(size.w, minDist);

    for (const e of input.existing ?? []) taken.add(e.x, e.y);

    const usable = lowland(input);

    const variantOf = (type: string): number => Math.floor(rnd() * stampVariants(style, type).length);

    const out: TerrainStamp[] = [];

    let mains = 0;

    for (let attempt = 0; attempt < target * ATTEMPTS_PER_SETTLEMENT && mains < target; attempt++) {
        const x = rnd() * size.w;

        const y = rnd() * size.h;

        const type = pickKind();

        if (!usable(x, y) || taken.near(x, y, minDist)) continue;

        taken.add(x, y);

        mains++;

        out.push({ t: type, v: variantOf(type), x, y, s: sizeOf(type), r: 0 });

        const [lo, hi] = SETTLEMENTS.satellites;

        const sats = lo + Math.floor(rnd() * (hi - lo + 1));

        const satType = symbolFor(style, SATELLITE_KIND);

        if (stampVariants(style, satType).length === 0) continue;

        for (let i = 0; i < sats; i++) {
            const angle = rnd() * Math.PI * 2;

            const dist = minDist * SETTLEMENTS.satelliteReach * (0.5 + rnd() * 0.5);

            const sx = x + Math.cos(angle) * dist;

            const sy = y + Math.sin(angle) * dist;

            if (!usable(sx, sy) || taken.near(sx, sy, minDist * SETTLEMENTS.satelliteScale)) continue;

            taken.add(sx, sy);

            out.push({ t: satType, v: variantOf(satType), x: sx, y: sy, s: SETTLEMENTS.satelliteScale * sizeOf(satType), r: 0 });
        }
    }

    return out;
}
