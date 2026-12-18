import { gaussBlur, landSigma, maskSigma, readChannel } from './blur';
import { type PickCtx,pickPaintedCategory } from './painted-pick';
import { reliefLow, ridgePeaks } from './relief';
import { createBiomeSampler, type Rgb } from './stamp-grade';

import { ATLAS_STAMPS, FOREST_EDGE } from '@/lib/constants/terrain/atlas';
import { paintedCellFactor } from '@/lib/constants/terrain/painted-density';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { refScale, WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { StampLook, TerrainStyle } from '@/types/terrain';

export type AutoStampKind = 'tree' | 'pine' | 'mount' | 'mount-desert';

export type { PaintedCategory } from './painted-pick';
export { paintedForest, paintedMount, type PaintedPick, SNOW_LEVEL } from './painted-pick';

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

export interface AutoStamp {
    kind: AutoStampKind;
    v: number;
    x: number;
    y: number;
    s: number;
    /** Catalog category of a painted auto stamp; absent for the procedural sprites. */
    cat?: string;
    /** Ground colour under a painted stamp (grading target). */
    tint?: Rgb;
    /** Grass or savanna ground: autumn-coloured variants are allowed. */
    autumn?: boolean;
}

const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;

const TREE_CELL = 10;

const MOUNT_CELL = 26;

export function scatterAutoStamps(
    set: MaskSet,
    size: { w: number; h: number },
    seed: number,
    style: TerrainStyle,
    worldScale = 1,
    look: StampLook = 'schematic',
): AutoStamp[] {
    const { w, h } = set;

    const rs = refScale(size, worldScale);

    const land = gaussBlur(readChannel(set, 'land'), w, h, landSigma(WORLD_BLUR.land[1], set, worldScale));

    const snow = gaussBlur(readChannel(set, 'snow'), w, h, maskSigma(WORLD_BLUR.snow, set));

    const desert = gaussBlur(readChannel(set, 'desert'), w, h, maskSigma(WORLD_BLUR.desert, set));

    const painted = look === 'painted';

    const dead = painted
        ? gaussBlur(readChannel(set, 'ash'), w, h, maskSigma(WORLD_BLUR.ash, set))
        : null;

    if (dead) {
        const badlands = gaussBlur(readChannel(set, 'badlands'), w, h, maskSigma(WORLD_BLUR.badlands, set));

        for (let i = 0; i < dead.length; i++) dead[i] = Math.max(dead[i], badlands[i]);
    }

    const sample = painted ? createBiomeSampler(set) : null;

    const catalog = STAMP_CATALOG[style];

    const forest = readChannel(set, 'forest');

    const forestBlur = painted ? gaussBlur(forest, w, h, maskSigma(WORLD_BLUR.forest, set)) : null;

    const mount = readChannel(set, 'mount');

    const out: AutoStamp[] = [];

    const at = (f: Float32Array, x: number, y: number) => {
        const mx = clamp(Math.floor((x / size.w) * w), 0, w - 1);

        const my = clamp(Math.floor((y / size.h) * h), 0, h - 1);

        return f[my * w + mx];
    };

    const scat = (baseCell: number, mask: Float32Array, mount: boolean) => {
        const cellRef = painted ? baseCell * paintedCellFactor(style, mount ? 'mount' : 'forest') : baseCell;

        const cell = cellRef / rs;

        const nx = Math.ceil((size.w * rs) / cellRef);

        const ny = Math.ceil((size.h * rs) / cellRef);

        const consumed = new Set<number>();

        for (let gy = 0; gy < ny; gy++) {
            for (let gx = 0; gx < nx; gx++) {
                if (consumed.has(gy * nx + gx)) continue;

                const rng = mulberry32(
                    (gx * 73856093) ^ (gy * 19349663) ^ (cellRef * 83492791) ^ seed,
                );

                const x = (gx + rng()) * cell;

                const y = (gy + rng()) * cell;

                const m = at(mask, x, y);

                if (at(land, x, y) < 0.64 || rng() > m * 1.15) {
                    continue;
                }

                if (forestBlur && !mount) {
                    const e = at(forestBlur, x, y);

                    // relative test: painted strengths vary, so "interior" = no neighbour ring point much weaker than this one
                    const reach = cell * FOREST_EDGE.reach;

                    const edge = RING.some(([dx, dy]) => at(forestBlur, x + dx * reach, y + dy * reach) < e * FOREST_EDGE.drop);

                    if (!edge && rng() >= FOREST_EDGE.interior) continue;
                }

                const v = rng();

                const variant = Math.floor(v * 8);

                if (painted && dead && sample) {
                    const mx = (x / size.w) * w;

                    const my = (y / size.h) * h;

                    const biome = sample(mx, my);

                    const pick: PickCtx = {
                        kind: mount ? 'mount' : 'tree',
                        snow: at(snow, x, y),
                        dead: at(dead, x, y),
                        mount: m,
                        rangeOk: false,
                        roll: v,
                        jungle: biome.weights.jungle,
                        steppe: biome.weights.steppe,
                        desert: at(desert, x, y),
                        dense: !mount && [[cell, 0], [0, cell], [cell, cell]].every(([dx, dy]) => at(mask, x + dx, y + dy) > 0.8) && m > 0.8,
                    };

                    if (mount) {
                        const near = [cell * 2, -cell * 2].flatMap((d) => [at(mask, x + d, y), at(mask, x, y + d)]);

                        // a range stands for ~3 mountain cells: thin out and skip two neighbours
                        pick.rangeOk = near.every((n) => n > 0.5) && mulberry32((gx * 7919) ^ (gy * 104729) ^ seed)() < 0.3;
                    }

                    const cat = pickPaintedCategory(pick, catalog);

                    if (cat.endsWith('mountain-range')) {
                        consumed.add(gy * nx + gx + 1);
                        consumed.add((gy + 1) * nx + gx);
                    }

                    if (cat.startsWith('wm-forest-clump')) {
                        [gx + 1, gx].forEach((cx) => consumed.add((gy + 1) * nx + cx));
                        consumed.add(gy * nx + gx + 1);
                    }

                    out.push({
                        kind: mount ? 'mount' : 'tree',
                        v: Math.floor(v * 1000),
                        x,
                        y,
                        s: mount ? 0.8 + m * 0.6 : 0.85 + m * 0.35,
                        cat,
                        tint: biome.tint,
                        autumn: biome.grassy,
                    });

                    continue;
                }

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

    scat(TREE_CELL, forest, false);

    const ridges = () => {
        if (!sample || !dead) return;

        const mountCell = MOUNT_CELL * paintedCellFactor(style, 'mount');

        const cellPx = Math.max(1, Math.round(((ATLAS_STAMPS.ridgeCells * mountCell) / rs) * (w / size.w)));

        for (const pk of ridgePeaks(reliefLow(set, worldScale), ATLAS_STAMPS.ridgeMinHeight, cellPx)) {
            const x = pk.u * size.w;

            const y = pk.v * size.h;

            const m = at(mount, x, y);

            if (m < ATLAS_STAMPS.ridgeMinMount || at(land, x, y) < 0.64) continue;

            const v = mulberry32(((Math.floor(x) * 73856093) ^ (Math.floor(y) * 19349663) ^ seed) >>> 0)();

            const pick: PickCtx = {
                kind: 'mount',
                snow: at(snow, x, y),
                dead: at(dead, x, y),
                mount: m,
                rangeOk: false,
                roll: v,
                desert: at(desert, x, y),
                dense: false,
                height: pk.h,
            };

            const biome = sample((x / size.w) * w, (y / size.h) * h);

            out.push({
                kind: 'mount',
                v: Math.floor(v * 1000),
                x,
                y,
                s: 0.8 + m * 0.6,
                cat: pickPaintedCategory(pick, catalog),
                tint: biome.tint,
                autumn: biome.grassy,
            });
        }
    };

    const hills = () => {
        if (!sample) return;

        const hillMask = gaussBlur(readChannel(set, 'hills'), w, h, maskSigma(6, set));

        const mountBlur = gaussBlur(mount, w, h, maskSigma(WORLD_BLUR.mount, set));

        const cell = ATLAS_STAMPS.hillCell / rs;

        const nx = Math.ceil(size.w / cell);

        const ny = Math.ceil(size.h / cell);

        for (let gy = 0; gy < ny; gy++) {
            for (let gx = 0; gx < nx; gx++) {
                const rng = mulberry32(((gx * 73856093) ^ (gy * 19349663) ^ (ATLAS_STAMPS.hillCell * 83492791) ^ seed) >>> 0);

                const x = (gx + rng()) * cell;

                const y = (gy + rng()) * cell;

                const m = at(hillMask, x, y);

                if (at(land, x, y) < 0.64 || at(mountBlur, x, y) >= ATLAS_STAMPS.hillMountMax) continue;

                if (rng() > m * ATLAS_STAMPS.hillChance) continue;

                const v = rng();

                const biome = sample((x / size.w) * w, (y / size.h) * h);

                const pick: PickCtx = { kind: 'mount', snow: 0, dead: 0, mount: 0.3, rangeOk: false, roll: v, desert: 0, dense: false };

                out.push({
                    kind: 'mount',
                    v: Math.floor(v * 1000),
                    x,
                    y,
                    s: 0.8 + m * 0.4,
                    cat: pickPaintedCategory(pick, catalog),
                    tint: biome.tint,
                    autumn: biome.grassy,
                });
            }
        }
    };

    if (painted) {
        ridges();
        hills();
    } else {
        scat(MOUNT_CELL, mount, true);
    }

    return out.sort((a, b) => a.y - b.y);
}
