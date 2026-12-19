import type { AutoStamp } from './auto-stamp-types';
import { gaussBlur, landSigma, maskSigma, readChannel } from './blur';
import { carpetBudget, type CarpetLayer, carpetScatter } from './carpet';
import { CARPET_SETS, type CarpetKind, pickCarpetCategory } from './carpet-sets';
import { createBiomeSampler } from './stamp-grade';

import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { paintedRefSize } from '@/lib/constants/terrain/painted-density';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { refScale, WORLD_BLUR, type WorldChannel } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainStyle } from '@/types/terrain';

const LAND_MIN = 0.64;

// The budget is an expectation; the margin keeps random overshoot under the cap.
const CAP_MARGIN = 0.9;

const HILL_RING = { lo: 0.15, hi: 0.35, soft: 0.05, mountMax: 0.2 } as const;

interface Spec {
    kind: CarpetKind;
    field: Float32Array;
    ref: string;
    lo: number;
    hi: number;
    size: { edge: number; core: number; jitter: number };
    cluster: number;
}

const combine = (n: number, f: (i: number) => number) => {
    const out = new Float32Array(n);

    for (let i = 0; i < n; i++) out[i] = f(i);

    return out;
};

// Painted worlds shrink carpet stamps by sqrt(worldScale) only, so a bigger world gets more but not tiny stamps.
export function scatterCarpets(
    set: MaskSet,
    size: { w: number; h: number },
    seed: number,
    style: TerrainStyle,
    worldScale: number,
    catalog: Parameters<typeof pickCarpetCategory>[1] = STAMP_CATALOG[style],
): AutoStamp[] {
    const { w, h } = set;

    const n = w * h;

    const blur = (c: WorldChannel, sigma: number) => gaussBlur(readChannel(set, c), w, h, sigma);

    const land = gaussBlur(readChannel(set, 'land'), w, h, landSigma(WORLD_BLUR.land[1], set, worldScale));

    const snow = blur('snow', maskSigma(WORLD_BLUR.snow, set));

    const desert = blur('desert', maskSigma(WORLD_BLUR.desert, set));

    const forest = blur('forest', maskSigma(WORLD_BLUR.forest, set));

    const mount = blur('mount', maskSigma(WORLD_BLUR.mount, set));

    const necrotic = blur('necrotic', maskSigma(WORLD_BLUR.necrotic, set));

    const cave = blur('cave', maskSigma(WORLD_BLUR.cave, set));

    const hills = blur('hills', maskSigma(6, set));

    const open = (i: number) => Math.max(forest[i], mount[i]);

    const bg = (c: WorldChannel, sigma: number) => {
        const f = blur(c, maskSigma(sigma, set));

        return combine(n, (i) => Math.max(0, f[i] - open(i)));
    };

    const ring = (m: number) => clamp(Math.min((m - HILL_RING.lo) / HILL_RING.soft, (HILL_RING.hi - m) / HILL_RING.soft), 0, 1);

    const hillFringe = combine(n, (i) => {
        const hill = hills[i] * (1 - clamp((mount[i] - HILL_RING.mountMax) / HILL_RING.soft, 0, 1));

        return Math.max(hill, ring(mount[i]));
    });

    const { forest: fr, mount: mt } = ATLAS_CARPET;

    const specs: Spec[] = [
        { kind: 'forest', field: forest, ref: 'tree', ...fr, size: ATLAS_CARPET.treeSize, cluster: ATLAS_CARPET.clusterK },
        { kind: 'mount', field: mount, ref: 'mountain', ...mt, size: ATLAS_CARPET.mountSize, cluster: ATLAS_CARPET.clusterK },
        { kind: 'hills', field: hillFringe, ref: 'hill', ...mt, size: ATLAS_CARPET.mountSize, cluster: 0 },
        { kind: 'snow', field: bg('snow', WORLD_BLUR.snow), ref: 'pine', ...fr, size: ATLAS_CARPET.treeSize, cluster: 0 },
        { kind: 'desert', field: bg('desert', WORLD_BLUR.desert), ref: 'tree', ...fr, size: ATLAS_CARPET.treeSize, cluster: 0 },
        { kind: 'badlands', field: bg('badlands', WORLD_BLUR.badlands), ref: 'tree', ...fr, size: ATLAS_CARPET.treeSize, cluster: 0 },
        { kind: 'crystal', field: bg('crystal', WORLD_BLUR.crystal), ref: 'tree', ...fr, size: ATLAS_CARPET.treeSize, cluster: 0 },
        { kind: 'necrotic', field: bg('necrotic', WORLD_BLUR.necrotic), ref: 'tree', ...fr, size: ATLAS_CARPET.treeSize, cluster: 0 },
        { kind: 'cave', field: bg('cave', WORLD_BLUR.cave), ref: 'tree', ...fr, size: ATLAS_CARPET.treeSize, cluster: 0 },
        {
            kind: 'grass',
            field: combine(n, (i) => Math.max(0, 1 - Math.max(open(i), snow[i], desert[i], necrotic[i], cave[i]))),
            ref: 'tree',
            ...fr,
            size: ATLAS_CARPET.treeSize,
            cluster: 0,
        },
    ];

    const sample = createBiomeSampler(set);

    const rs1 = refScale(size, 1);

    const shrink = Math.sqrt(worldScale);

    const dims = (ref: string) => paintedRefSize(style, ref) ?? paintedRefSize(style, 'tree') ?? { w: 28, h: 31 };

    const layers: CarpetLayer[] = specs.map((s, i) => {
        const d = dims(s.ref);

        const dens = Math.max(0.001, CARPET_SETS[s.kind].density);

        const k = (ATLAS_CARPET.scale / rs1 / shrink) / Math.sqrt(dens);

        return {
            field: s.field,
            w,
            h,
            cell: { x: d.w * k * (1 - ATLAS_CARPET.overlapX), y: d.h * k * (1 - ATLAS_CARPET.overlapY) },
            lo: s.lo,
            hi: s.hi,
            size: s.size,
            clusterK: s.cluster,
            salt: i + 1,
        };
    });

    const mult = carpetBudget(layers, size, ATLAS_CARPET.maxStamps * CAP_MARGIN);

    const at = (f: Float32Array, x: number, y: number) =>
        f[clamp(Math.floor((y / size.h) * h), 0, h - 1) * w + clamp(Math.floor((x / size.w) * w), 0, w - 1)];

    const out: AutoStamp[] = [];

    layers.forEach((layer, li) => {
        const spec = specs[li];

        const scaled = { ...layer, cell: { x: layer.cell.x * mult, y: layer.cell.y * mult } };

        for (const p of carpetScatter(scaled, size, seed)) {
            if (at(land, p.x, p.y) < LAND_MIN) continue;

            const biome = sample((p.x / size.w) * w, (p.y / size.h) * h);

            const cat = pickCarpetCategory(
                { kind: spec.kind, roll: p.roll, snow: at(snow, p.x, p.y), desert: at(desert, p.x, p.y), weights: biome.weights },
                catalog,
            );

            if (!cat) continue;

            out.push({
                kind: spec.kind === 'forest' || spec.kind === 'snow' || spec.kind === 'grass' ? 'tree' : 'mount',
                v: Math.floor(((p.roll * 1000) % 1) * 1000),
                x: p.x,
                y: p.y,
                s: p.s * ATLAS_CARPET.scale,
                cat,
                tint: biome.tint,
                autumn: biome.grassy,
                f: p.f,
            });
        }
    });

    return out.sort((a, b) => a.y - b.y);
}
