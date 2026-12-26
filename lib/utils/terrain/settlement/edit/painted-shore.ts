import { LOCATION_WATERS } from '@/lib/constants/terrain/materials/location';
import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { materialSlot } from '@/lib/utils/terrain/scene';
import { groundMaterial, isCutOut } from '@/lib/utils/terrain/settlement/ground-materials';
import type { TerrainScene } from '@/types/maps/terrain';

/** Distance in settlement units from a point to the shore of the painted water, negative in the water. */
export type PaintedShore = (x: number, y: number) => number;

/** Settlement units per cell of the distance field: a large map has to take less than a frame per look at its masks. */
const CELL = 5;

/** Coverage from which a painted pixel shows its material. */
const COVERED = 128;

const FAR = 1e9;

interface Grid {
    cols: number;
    rows: number;
}

/** Squared distances along one line of `n` values, `stride` apart (Felzenszwalb and Huttenlocher). */
function alongLine(d: Float64Array, start: number, stride: number, n: number, line: Float64Array, hull: Int32Array, from: Float64Array): void {
    for (let i = 0; i < n; i++) line[i] = d[start + i * stride];

    let k = 0;

    hull[0] = 0;
    from[0] = -Infinity;
    from[1] = Infinity;

    for (let q = 1; q < n; q++) {
        const own = line[q] + q * q;

        let p = hull[k];

        let at = (own - line[p] - p * p) / (2 * (q - p));

        while (k > 0 && at <= from[k]) {
            p = hull[--k];
            at = (own - line[p] - p * p) / (2 * (q - p));
        }

        hull[++k] = q;
        from[k] = at;
        from[k + 1] = Infinity;
    }

    k = 0;

    for (let q = 0; q < n; q++) {
        while (from[k + 1] < q) k++;

        d[start + q * stride] = (q - hull[k]) ** 2 + line[hull[k]];
    }
}

/** Cells from each cell to the nearest one that holds `value`. */
function distanceTo(water: Uint8Array, value: 0 | 1, { cols, rows }: Grid): Float64Array {
    const d = Float64Array.from(water, (v) => (v === value ? 0 : FAR));

    const n = Math.max(cols, rows);

    const buffers = [new Float64Array(n), new Int32Array(n), new Float64Array(n + 1)] as const;

    for (let x = 0; x < cols; x++) alongLine(d, x, cols, rows, ...buffers);

    for (let y = 0; y < rows; y++) alongLine(d, y * cols, 1, cols, ...buffers);

    return d.map(Math.sqrt);
}

function shoreField(water: Uint8Array, grid: Grid): Float32Array {
    const toWater = distanceTo(water, 1, grid);

    const toLand = distanceTo(water, 0, grid);

    return Float32Array.from(water, (wet, i) => (wet ? 0.5 - toLand[i] : toWater[i] - 0.5));
}

function sampler(field: Float32Array, { cols, rows }: Grid, su: { w: number; h: number }): PaintedShore {
    return (x, y) => {
        const gx = clamp((x / su.w) * cols - 0.5, 0, cols - 1);

        const gy = clamp((y / su.h) * rows - 0.5, 0, rows - 1);

        const x0 = Math.floor(gx);

        const y0 = Math.floor(gy);

        const x1 = Math.min(cols - 1, x0 + 1);

        const row = (r: number) => field[r * cols + x0] + (field[r * cols + x1] - field[r * cols + x0]) * (gx - x0);

        const top = row(y0);

        return ((top + (row(Math.min(rows - 1, y0 + 1)) - top) * (gy - y0)) * su.w) / cols;
    };
}

interface Known {
    water: Uint8Array;
    su: string;
    shore: PaintedShore | null;
}

const known = new WeakMap<MaskSet, Known>();

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;

    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;

    return true;
}

/** The painted materials from the first water up, in the order the picture lays them. */
function layersFromWater({ materials }: TerrainScene, set: MaskSet) {
    const drawn = materials.flatMap((id, i) => (groundMaterial(id) && set.data[i >> 2] ? [{ ...materialSlot(i), id, wet: LOCATION_WATERS.includes(id) }] : []));

    const inOrder = [...drawn.filter(({ id }) => !isCutOut(id)), ...drawn.filter(({ id }) => isCutOut(id))];

    const first = inOrder.findIndex(({ wet }) => wet);

    return first < 0 ? [] : inOrder.slice(first);
}

/** The masks change in place, so they are read on every call; the distances are computed anew only when the water differs. */
export function paintedShore(scene: TerrainScene, set: MaskSet): PaintedShore | null {
    const { settlement } = scene;

    const layers = layersFromWater(scene, set);

    if (!settlement || !layers.length) return null;

    const { w, h } = settlement;

    const step = Math.max(1, Math.round((CELL * set.w) / w));

    const grid = { cols: Math.ceil(set.w / step), rows: Math.ceil(set.h / step) };

    const water = new Uint8Array(grid.cols * grid.rows);

    const middle = (cell: number, size: number) => Math.min(size - 1, cell * step + (step >> 1));

    for (const { mask, channel, wet } of layers) {
        const data = set.data[mask];

        for (let y = 0; y < grid.rows; y++)
            for (let x = 0; x < grid.cols; x++)
                if (data[(middle(y, set.h) * set.w + middle(x, set.w)) * 4 + channel] >= COVERED) water[y * grid.cols + x] = wet ? 1 : 0;
    }

    const last = known.get(set);

    const su = `${w}x${h}`;

    if (last?.su === su && sameBytes(last.water, water)) return last.shore;

    const shore = water.includes(1) ? sampler(shoreField(water, grid), grid, { w, h }) : null;

    known.set(set, { water, su, shore });

    return shore;
}
