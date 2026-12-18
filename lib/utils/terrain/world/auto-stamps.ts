import { gaussBlur, landSigma, maskSigma, readChannel } from './blur';

import { paintedCellFactor } from '@/lib/constants/terrain/painted-density';
import { refScale, WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { StampLook, TerrainStyle } from '@/types/terrain';

export type AutoStampKind = 'tree' | 'pine' | 'mount' | 'mount-desert';

export type PaintedCategory =
    | 'tree'
    | 'pine'
    | 'pine-snow'
    | 'tree-dead'
    | 'mountain'
    | 'mountain-snow'
    | 'mountain-range'
    | 'hill';

export const PAINTED_CATEGORIES: readonly PaintedCategory[] = [
    'tree',
    'pine',
    'pine-snow',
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
    cat?: PaintedCategory;
}

export interface PaintedPick {
    snow: number;
    /** Max of the ash and badlands coverage. */
    dead: number;
    mount: number;
    /** The 2-cell neighbourhood is mountain too. */
    rangeOk: boolean;
    /** Uniform draw in [0, 1) already used for the schematic pine split. */
    roll: number;
}

export const SNOW_LEVEL = 0.4;

export function paintedForest({ snow, dead, roll }: PaintedPick): PaintedCategory {
    if (snow > SNOW_LEVEL) return 'pine-snow';

    if (dead > 0.5) return 'tree-dead';

    return roll > 0.8 ? 'pine' : 'tree';
}

export function paintedMount({ snow, mount, rangeOk }: PaintedPick): PaintedCategory {
    if (snow > SNOW_LEVEL) return 'mountain-snow';

    if (mount > 0.85 && rangeOk) return 'mountain-range';

    if (mount > 0.25 && mount < 0.45) return 'hill';

    return 'mountain';
}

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

    const forest = readChannel(set, 'forest');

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

                const v = rng();

                const variant = Math.floor(v * 8);

                if (painted && dead) {
                    const pick: PaintedPick = {
                        snow: at(snow, x, y),
                        dead: at(dead, x, y),
                        mount: m,
                        rangeOk: false,
                        roll: v,
                    };

                    if (mount) {
                        const near = [cell * 2, -cell * 2].flatMap((d) => [at(mask, x + d, y), at(mask, x, y + d)]);

                        // a range stands for ~3 mountain cells: thin out and skip two neighbours
                        pick.rangeOk = near.every((n) => n > 0.5) && mulberry32((gx * 7919) ^ (gy * 104729) ^ seed)() < 0.3;

                        const cat = paintedMount(pick);

                        if (cat === 'mountain-range') {
                            consumed.add(gy * nx + gx + 1);
                            consumed.add((gy + 1) * nx + gx);
                        }

                        out.push({ kind: 'mount', v: Math.floor(v * 1000), x, y, s: 0.8 + m * 0.6, cat });
                    } else {
                        out.push({ kind: 'tree', v: Math.floor(v * 1000), x, y, s: 0.85 + m * 0.35, cat: paintedForest(pick) });
                    }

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
    scat(MOUNT_CELL, mount, true);

    return out.sort((a, b) => a.y - b.y);
}
