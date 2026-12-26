import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/maps/terrain';

export function cellCoverage(
    set: MaskSet,
    materialCount: number,
    cols: number,
    rows: number,
    cellPx: number,
): Float32Array {
    const out = new Float32Array(cols * rows * materialCount);

    for (let m = 0; m < materialCount; m++) {
        const mask = set.data[m >> 2];

        if (!mask) {
            continue;
        }

        const ch = m & 3;

        for (let cy = 0; cy < rows; cy++) {
            for (let cx = 0; cx < cols; cx++) {
                const px0 = cx * cellPx;

                const py0 = cy * cellPx;

                const px1 = Math.min(set.w, px0 + cellPx);

                const py1 = Math.min(set.h, py0 + cellPx);

                let sum = 0;

                for (let y = py0; y < py1; y++) {
                    for (let x = px0; x < px1; x++) {
                        sum += mask[(y * set.w + x) * 4 + ch];
                    }
                }

                out[(cy * cols + cx) * materialCount + m] =
                    sum / (cellPx * cellPx * 255);
            }
        }
    }

    return out;
}

/** Material coverage of every cell of a battle scene; null for the others. */
export function battleCoverage({ battle, materials }: TerrainScene, masks: MaskSet): Float32Array | null {
    if (!battle) return null;

    return cellCoverage(masks, materials.length, battle.cols, battle.rows, Math.max(1, Math.round(masks.w / battle.cols)));
}

export function dominantMaterial(
    cov: Float32Array,
    cell: number,
    materialCount: number,
): number | null {
    for (let m = materialCount - 1; m >= 0; m--) {
        if (cov[cell * materialCount + m] > 0.5) {
            return m;
        }
    }

    return null;
}
