import { hexVertices } from '@/lib/utils/battle/grid/hex';
import { mapSize } from '@/lib/utils/battle/grid/layout';
import { cellCoverage } from '@/lib/utils/terrain/mask/coverage';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { GridKind } from '@/types/battle-grid';

export interface CoverageMap {
    cols: number;
    rows: number;
    gridType?: GridKind;
}

type Pt = { x: number; y: number };

export function insideConvex(poly: Pt[], x: number, y: number): boolean {
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];

        const b = poly[(i + 1) % poly.length];

        if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) < 0) return false;
    }

    return true;
}

/** A hex cell as a convex polygon in mask pixels (the same mapping `battleCoverage` samples). */
export function hexCellPolygon(set: Pick<MaskSet, 'w' | 'h'>, map: CoverageMap, col: number, row: number): Pt[] {
    const unit = mapSize({ cols: map.cols, rows: map.rows }, 'hex');

    const sx = set.w / unit.width;

    const sy = set.h / unit.height;

    return hexVertices({ x: col, y: row }).map((v) => ({ x: v.x * sx, y: v.y * sy }));
}

function hexCoverage(set: MaskSet, count: number, map: CoverageMap): Float32Array {
    const { cols, rows } = map;

    const out = new Float32Array(cols * rows * count);

    for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols; col++) {
            const poly = hexCellPolygon(set, map, col, row);

            const x0 = Math.max(0, Math.floor(Math.min(...poly.map((p) => p.x))));

            const x1 = Math.min(set.w - 1, Math.ceil(Math.max(...poly.map((p) => p.x))));

            const y0 = Math.max(0, Math.floor(Math.min(...poly.map((p) => p.y))));

            const y1 = Math.min(set.h - 1, Math.ceil(Math.max(...poly.map((p) => p.y))));

            const sums = new Float64Array(count);

            let inside = 0;

            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++) {
                    if (!insideConvex(poly, x + 0.5, y + 0.5)) continue;

                    inside++;

                    for (let m = 0; m < count; m++) {
                        const mask = set.data[m >> 2];

                        if (mask) sums[m] += mask[(y * set.w + x) * 4 + (m & 3)];
                    }
                }

            if (inside === 0) continue;

            for (let m = 0; m < count; m++)
                out[(row * cols + col) * count + m] = sums[m] / (inside * 255);
        }

    return out;
}

export function battleCoverage(set: MaskSet, count: number, map: CoverageMap): Float32Array {
    if (map.gridType === 'hex') return hexCoverage(set, count, map);

    return cellCoverage(set, count, map.cols, map.rows, set.w / map.cols);
}
