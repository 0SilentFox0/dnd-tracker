import type { AutoStamp } from './auto-stamp-types';
import { createBlurMemo, landSigma, maskSigma } from './blur';
import { carpetBudget, type CarpetLayer, carpetScatter } from './carpet';
import { type CarpetKind, pickCarpetCategory } from './carpet-sets';
import { createBiomeSampler } from './stamp-grade';

import { atlasTable,type AtlasTone } from '@/lib/constants/terrain/atlas';
import { paintedRefSize } from '@/lib/constants/terrain/painted-density';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { refScale, WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainStyle } from '@/types/terrain';

const LAND_MIN = 0.64;

// The budget is an expectation; the margin keeps random overshoot under the cap.
const CAP_MARGIN = 0.9;

const HILL_RING = { lo: 0.15, hi: 0.35, soft: 0.05, mountMax: 0.2 } as const;

type CarpetTable = ReturnType<typeof atlasTable<'carpet'>>;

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

type OwnField = (channel: Exclude<keyof typeof WORLD_BLUR, 'land'>) => Float32Array;

/** Where each kind of carpet grows and how big its stamps are. */
function carpetSpecs(carpet: CarpetTable, n: number, own: OwnField, hills: Float32Array): Spec[] {
    const snow = own('snow');

    const desert = own('desert');

    const forest = own('forest');

    const mount = own('mount');

    const necrotic = own('necrotic');

    const cave = own('cave');

    const open = (i: number) => Math.max(forest[i], mount[i]);

    const bg = (f: Float32Array) => {
        return combine(n, (i) => Math.max(0, f[i] - open(i)));
    };

    const ring = (m: number) => clamp(Math.min((m - HILL_RING.lo) / HILL_RING.soft, (HILL_RING.hi - m) / HILL_RING.soft), 0, 1);

    const hillFringe = combine(n, (i) => {
        const hill = hills[i] * (1 - clamp((mount[i] - HILL_RING.mountMax) / HILL_RING.soft, 0, 1));

        return Math.max(hill, ring(mount[i]));
    });

    const { forest: fr, mount: mt } = carpet;

    return [
        { kind: 'forest', field: forest, ref: 'tree', ...fr, size: carpet.treeSize, cluster: carpet.clusterK },
        { kind: 'mount', field: mount, ref: 'mountain', ...mt, size: carpet.mountSize, cluster: carpet.clusterK },
        { kind: 'hills', field: hillFringe, ref: 'hill', ...mt, size: carpet.hillSize, cluster: 0 },
        { kind: 'snow', field: bg(snow), ref: 'pine', ...fr, size: carpet.treeSize, cluster: 0 },
        { kind: 'desert', field: bg(desert), ref: 'tree', ...fr, size: carpet.treeSize, cluster: 0 },
        { kind: 'badlands', field: bg(own('badlands')), ref: 'tree', ...fr, size: carpet.treeSize, cluster: 0 },
        { kind: 'crystal', field: bg(own('crystal')), ref: 'tree', ...fr, size: carpet.treeSize, cluster: 0 },
        { kind: 'necrotic', field: bg(necrotic), ref: 'tree', ...fr, size: carpet.treeSize, cluster: 0 },
        { kind: 'cave', field: bg(cave), ref: 'tree', ...fr, size: carpet.treeSize, cluster: 0 },
        {
            kind: 'grass',
            field: combine(n, (i) => Math.max(0, 1 - Math.max(open(i), snow[i], desert[i], necrotic[i], cave[i]))),
            ref: 'tree',
            ...fr,
            size: carpet.treeSize,
            cluster: 0,
        },
    ];
}

// Painted worlds shrink carpet stamps by sqrt(worldScale) only, so a bigger world gets more but not tiny stamps.
export function scatterCarpets(
    set: MaskSet,
    size: { w: number; h: number },
    seed: number,
    style: TerrainStyle,
    worldScale: number,
    catalog: Parameters<typeof pickCarpetCategory>[1] = STAMP_CATALOG[style],
    tone: AtlasTone = 'inkarnate',
): AutoStamp[] {
    const carpet = atlasTable(tone, 'carpet');

    const { w, h } = set;

    const n = w * h;

    const blurred = createBlurMemo(set);

    const land = blurred('land', landSigma(WORLD_BLUR.land[1], set, worldScale));

    const own: OwnField = (c) => blurred(c, maskSigma(WORLD_BLUR[c], set));

    const snow = own('snow');

    const desert = own('desert');

    const specs = carpetSpecs(carpet, n, own, blurred('hills', maskSigma(6, set)));

    const sample = createBiomeSampler(set, blurred);

    const rs1 = refScale(size, 1);

    const shrink = Math.sqrt(worldScale);

    const dims = (ref: string) => paintedRefSize(style, ref) ?? paintedRefSize(style, 'tree') ?? { w: 28, h: 31 };

    // Salt stays the spec index, so zero-density layers dropping out does not reshuffle the others.
    const active = specs.flatMap((s, i) => (carpet.sets[s.kind].density > 0 ? [{ s, i }] : []));

    const layers: CarpetLayer[] = active.map(({ s, i }) => {
        const d = dims(s.ref);

        const dens = carpet.sets[s.kind].density;

        const k = (carpet.scale / rs1 / shrink) / Math.sqrt(dens);

        return {
            field: s.field,
            w,
            h,
            cell: { x: d.w * k * (1 - carpet.overlapX), y: d.h * k * (1 - carpet.overlapY) },
            lo: s.lo,
            hi: s.hi,
            size: s.size,
            clusterK: s.cluster,
            salt: i + 1,
        };
    });

    const mult = carpetBudget(layers, size, carpet.maxStamps * CAP_MARGIN);

    const at = (f: Float32Array, x: number, y: number) =>
        f[clamp(Math.floor((y / size.h) * h), 0, h - 1) * w + clamp(Math.floor((x / size.w) * w), 0, w - 1)];

    const out: AutoStamp[] = [];

    layers.forEach((layer, li) => {
        const spec = active[li].s;

        const scaled = { ...layer, cell: { x: layer.cell.x * mult, y: layer.cell.y * mult } };

        for (const p of carpetScatter(scaled, size, seed)) {
            if (at(land, p.x, p.y) < LAND_MIN) continue;

            const biome = sample((p.x / size.w) * w, (p.y / size.h) * h);

            const cat = pickCarpetCategory(
                { kind: spec.kind, roll: p.roll, snow: at(snow, p.x, p.y), desert: at(desert, p.x, p.y), weights: biome.weights, rangeWeight: carpet.sets.mount.rangeWeight },
                catalog,
            );

            if (!cat) continue;

            out.push({
                kind: spec.kind === 'forest' || spec.kind === 'snow' || spec.kind === 'grass' ? 'tree' : 'mount',
                v: Math.floor(((p.roll * 1000) % 1) * 1000),
                x: p.x,
                y: p.y,
                s: p.s * carpet.scale,
                cat,
                tint: biome.tint,
                autumn: spec.kind === 'forest' && biome.grassy,
                f: p.f,
            });
        }
    });

    if (out.length > carpet.maxStamps) out.length = carpet.maxStamps;

    return out.sort((a, b) => a.y - b.y);
}
