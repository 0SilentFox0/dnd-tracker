import type { AutoStamp } from './auto-stamp-types';
import { carpetBudget, type CarpetLayer, carpetScatter } from './carpet';
import { type CarpetKind, pickCarpetCategory } from './carpet-sets';
import { biomeFields, createBiomeSampler } from './stamp-grade';

import { atlasTable,type AtlasTone } from '@/lib/constants/terrain/atlas';
import { paintedRefSize } from '@/lib/constants/terrain/painted-density';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { refScale, WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { type BlurredChannel, createBlurMemo, isBlank, landSigma, maskSigma } from '@/lib/utils/terrain/world/blur';
import type { TerrainStyle } from '@/types/maps/terrain';

const LAND_MIN = 0.64;

// The budget is an expectation; the margin keeps random overshoot under the cap.
const CAP_MARGIN = 0.9;

const HILL_RING = { lo: 0.15, hi: 0.35, soft: 0.05, mountMax: 0.2 } as const;

type CarpetTable = ReturnType<typeof atlasTable<'carpet'>>;

interface Spec {
    kind: CarpetKind;
    /** Null where nothing of the kind grows; called only for kinds the look scatters. */
    field: () => Float32Array | null;
    ref: string;
    lo: number;
    hi: number;
    size: { edge: number; core: number; jitter: number };
    cluster: number;
}

/** The highest of the fields at each point. */
function highest(n: number, fields: readonly Float32Array[]): Float32Array {
    const out = new Float32Array(n);

    for (const f of fields) {
        if (isBlank(f)) continue;

        for (let i = 0; i < n; i++) if (f[i] > out[i]) out[i] = f[i];
    }

    return out;
}

/** What of `field` shows between the woods and the mountains. */
function openPart(field: Float32Array, taken: Float32Array): Float32Array | null {
    if (isBlank(field)) return null;

    const out = new Float32Array(field.length);

    for (let i = 0; i < out.length; i++) if (field[i] > taken[i]) out[i] = field[i] - taken[i];

    return out;
}

const ring = (m: number) => clamp(Math.min((m - HILL_RING.lo) / HILL_RING.soft, (HILL_RING.hi - m) / HILL_RING.soft), 0, 1);

/** Hills away from the mountains, and a ring of them around each. */
function hillFringe(hills: Float32Array, mount: Float32Array): Float32Array | null {
    if (isBlank(mount)) return isBlank(hills) ? null : hills;

    const out = new Float32Array(hills.length);

    for (let i = 0; i < out.length; i++) {
        const m = mount[i];

        out[i] = m > 0 ? Math.max(hills[i] * (1 - clamp((m - HILL_RING.mountMax) / HILL_RING.soft, 0, 1)), ring(m)) : hills[i];
    }

    return out;
}

function grassOf(covered: Float32Array): Float32Array {
    for (let i = 0; i < covered.length; i++) covered[i] = Math.max(0, 1 - covered[i]);

    return covered;
}

type OwnField = (channel: Exclude<keyof typeof WORLD_BLUR, 'land'>) => Float32Array;

/** Where each kind of carpet grows and how big its stamps are. */
function carpetSpecs(carpet: CarpetTable, n: number, own: OwnField, hills: Float32Array): Spec[] {
    const forest = own('forest');

    const mount = own('mount');

    const taken = highest(n, [forest, mount]);

    const painted = (field: Float32Array) => () => (isBlank(field) ? null : field);

    const { forest: fr, mount: mt } = carpet;

    const sparse = (kind: 'snow' | 'desert' | 'badlands' | 'crystal' | 'necrotic' | 'cave', ref = 'tree'): Spec => ({
        kind,
        field: () => openPart(own(kind), taken),
        ref,
        ...fr,
        size: carpet.treeSize,
        cluster: 0,
    });

    return [
        { kind: 'forest', field: painted(forest), ref: 'tree', ...fr, size: carpet.treeSize, cluster: carpet.clusterK },
        { kind: 'mount', field: painted(mount), ref: 'mountain', ...mt, size: carpet.mountSize, cluster: carpet.clusterK },
        { kind: 'hills', field: () => hillFringe(hills, mount), ref: 'hill', ...mt, size: carpet.hillSize, cluster: 0 },
        sparse('snow', 'pine'),
        sparse('desert'),
        sparse('badlands'),
        sparse('crystal'),
        sparse('necrotic'),
        sparse('cave'),
        {
            kind: 'grass',
            field: () => grassOf(highest(n, [taken, own('snow'), own('desert'), own('necrotic'), own('cave')])),
            ref: 'tree',
            ...fr,
            size: carpet.treeSize,
            cluster: 0,
        },
    ];
}

interface CarpetOptions {
    worldScale: number;
    catalog?: Parameters<typeof pickCarpetCategory>[1];
    tone?: AtlasTone;
    blurred?: BlurredChannel;
}

const withDefaults = (set: MaskSet, style: TerrainStyle, options: CarpetOptions) => ({
    ...options,
    catalog: options.catalog ?? STAMP_CATALOG[style],
    tone: options.tone ?? 'inkarnate',
    blurred: options.blurred ?? createBlurMemo(set),
});

interface ActiveSpec {
    s: ReturnType<typeof carpetSpecs>[number];
    i: number;
    field: Float32Array;
}

function carpetLayers(
    active: ActiveSpec[],
    of: { set: MaskSet; style: TerrainStyle; carpet: ReturnType<typeof atlasTable<'carpet'>>; scale: number },
): CarpetLayer[] {
    const { set, style, carpet } = of;

    const dims = (ref: string) => paintedRefSize(style, ref) ?? paintedRefSize(style, 'tree') ?? { w: 28, h: 31 };

    return active.map(({ s, i, field }) => {
        const d = dims(s.ref);

        const k = carpet.scale / of.scale / Math.sqrt(carpet.sets[s.kind].density);

        return {
            field,
            w: set.w,
            h: set.h,
            cell: { x: d.w * k * (1 - carpet.overlapX), y: d.h * k * (1 - carpet.overlapY) },
            lo: s.lo,
            hi: s.hi,
            size: s.size,
            clusterK: s.cluster,
            salt: i + 1,
        };
    });
}

// Painted worlds shrink carpet stamps by sqrt(worldScale) only, so a bigger world gets more but not tiny stamps.
export function scatterCarpets(
    set: MaskSet,
    size: { w: number; h: number },
    seed: number,
    style: TerrainStyle,
    options: CarpetOptions,
): AutoStamp[] {
    const { worldScale, catalog, tone, blurred } = withDefaults(set, style, options);

    const carpet = atlasTable(tone, 'carpet');

    const { w, h } = set;

    const n = w * h;

    const land = blurred('land', landSigma(WORLD_BLUR.land[1], set, worldScale));

    const own: OwnField = (c) => blurred(c, maskSigma(WORLD_BLUR[c], set));

    const snow = own('snow');

    const desert = own('desert');

    const specs = carpetSpecs(carpet, n, own, blurred('hills', maskSigma(6, set)));

    const sample = createBiomeSampler(set, biomeFields(set, blurred));

    const rs1 = refScale(size, 1);

    const shrink = Math.sqrt(worldScale);

    // Salt stays the spec index, so layers dropping out do not reshuffle the others.
    const active = specs.flatMap((s, i) => {
        const field = carpet.sets[s.kind].density > 0 ? s.field() : null;

        return field ? [{ s, i, field }] : [];
    });

    const layers = carpetLayers(active, { set, style, carpet, scale: rs1 * shrink });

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
