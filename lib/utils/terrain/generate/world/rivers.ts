import { type Rng } from '@/lib/utils/common/rng';
import { type Grid, SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';

const EPS = 1e-5;

const LAKE_DEPTH = 0.01;

const MIN_RIVER_CELLS = 6;

const SPACING = 10;

export interface Hydrology {
    fill: Float32Array;
    dir: Int32Array;
    lakeDepth: Float32Array;
}

/** Smallest key first, the smaller cell on a tie. A cell goes in at most once. */
class CellHeap {
    size = 0;

    private readonly keys: Float32Array;
    private readonly cells: Int32Array;

    constructor(capacity: number) {
        this.keys = new Float32Array(capacity);
        this.cells = new Int32Array(capacity);
    }

    push(key: number, cell: number) {
        const { keys, cells } = this;

        let i = this.size++;

        while (i > 0) {
            const parent = (i - 1) >> 1;

            if (keys[parent] < key || (keys[parent] === key && cells[parent] < cell)) break;

            keys[i] = keys[parent];
            cells[i] = cells[parent];
            i = parent;
        }

        keys[i] = key;
        cells[i] = cell;
    }

    pop(): number {
        const { keys, cells } = this;

        const top = cells[0];

        const size = --this.size;

        const key = keys[size];

        const cell = cells[size];

        let i = 0;

        for (;;) {
            let child = 2 * i + 1;

            if (child >= size) break;

            const right = child + 1;

            if (right < size && (keys[right] < keys[child] || (keys[right] === keys[child] && cells[right] < cells[child]))) child = right;

            if (key < keys[child] || (key === keys[child] && cell < cells[child])) break;

            keys[i] = keys[child];
            cells[i] = cells[child];
            i = child;
        }

        keys[i] = key;
        cells[i] = cell;

        return top;
    }
}

/** Priority-flood depression filling (Barnes et al.) with flow directions towards the sea. */
export function priorityFlood(heights: Float32Array, grid: Grid): Hydrology {
    const n = grid.w * grid.h;

    const fill = new Float32Array(n);

    const dir = new Int32Array(n).fill(-1);

    const done = new Uint8Array(n);

    const heap = new CellHeap(n);

    const touchesLand = (i: number): boolean => {
        const x = i % grid.w;

        const y = (i - x) / grid.w;

        for (let ny = Math.max(0, y - 1); ny <= Math.min(grid.h - 1, y + 1); ny++) {
            for (let nx = Math.max(0, x - 1); nx <= Math.min(grid.w - 1, x + 1); nx++) {
                if (heights[ny * grid.w + nx] > SEA_LEVEL) return true;
            }
        }

        return false;
    };

    for (let i = 0; i < n; i++) {
        if (heights[i] <= SEA_LEVEL) {
            fill[i] = heights[i];
            done[i] = 1;

            if (touchesLand(i)) heap.push(heights[i], i);
        }
    }

    while (heap.size > 0) {
        const cur = heap.pop();

        const cx = cur % grid.w;

        const cy = (cur - cx) / grid.w;

        for (let ny = Math.max(0, cy - 1); ny <= Math.min(grid.h - 1, cy + 1); ny++) {
            for (let nx = Math.max(0, cx - 1); nx <= Math.min(grid.w - 1, cx + 1); nx++) {
                const ni = ny * grid.w + nx;

                if (done[ni]) continue;

                done[ni] = 1;
                fill[ni] = Math.max(heights[ni], fill[cur] + EPS);
                dir[ni] = cur;
                heap.push(fill[ni], ni);
            }
        }
    }

    const lakeDepth = new Float32Array(n);

    for (let i = 0; i < n; i++) {
        if (heights[i] > SEA_LEVEL) lakeDepth[i] = fill[i] - heights[i];
    }

    return { fill, dir, lakeDepth };
}

export interface River {
    cells: number[];
}

/** Upstream cell count per cell (itself included). */
export function flowAccumulation({ dir }: Pick<Hydrology, 'dir'>): Float32Array {
    const flow = new Float32Array(dir.length).fill(1);

    const inflows = new Uint8Array(dir.length);

    for (const to of dir) if (to >= 0) inflows[to]++;

    const waits = inflows.slice();

    for (let source = 0; source < dir.length; source++) {
        if (inflows[source] > 0) continue;

        // down to the first cell that still waits for another inflow
        for (let cur = source, to = dir[cur]; to >= 0; cur = to, to = dir[cur]) {
            flow[to] += flow[cur];

            if (--waits[to] > 0) break;
        }
    }

    return flow;
}

const MOUTH_WIDTH = 1.5;

/** Full width per river cell: `riverW · (1 + 2·sqrt(t))`, t = flow gained since the source over the total gain; never narrows, mouth ×1.5. */
export function riverWidthsOf(cells: readonly number[], flow: Float32Array, riverW: number): number[] {
    const first = flow[cells[0]];

    const span = Math.max(1, flow[cells[cells.length - 1]] - first);

    let run = 0;

    const out = cells.map((c) => (run = Math.max(run, riverW * (1 + 2 * Math.sqrt(Math.max(0, flow[c] - first) / span)))));

    out[out.length - 1] *= MOUTH_WIDTH;

    return out;
}

export function traceRivers(
    hydro: Hydrology,
    heights: Float32Array,
    moisture: Float32Array,
    grid: Grid,
    count: number,
    rnd: Rng
): River[] {
    const candidates: number[] = [];

    for (let i = 0; i < heights.length; i++) {
        if (heights[i] > SEA_LEVEL + 0.06 && moisture[i] > 0.2 && hydro.lakeDepth[i] < LAKE_DEPTH) candidates.push(i);
    }

    const isRiver = new Uint8Array(heights.length);

    const rivers: River[] = [];

    const sources: number[] = [];

    for (let attempt = 0; attempt < count * 8 && rivers.length < count && candidates.length > 0; attempt++) {
        let best = candidates[Math.floor(rnd() * candidates.length)];

        for (let k = 0; k < 7; k++) {
            const c = candidates[Math.floor(rnd() * candidates.length)];

            if (heights[c] > heights[best]) best = c;
        }

        const bx = best % grid.w;

        const by = (best - bx) / grid.w;

        if (isRiver[best] || sources.some((s) => Math.hypot((s % grid.w) - bx, Math.floor(s / grid.w) - by) < SPACING)) continue;

        const cells: number[] = [];

        let cur = best;

        for (;;) {
            cells.push(cur);

            const water = heights[cur] <= SEA_LEVEL || hydro.lakeDepth[cur] >= LAKE_DEPTH;

            if (water || (isRiver[cur] && cells.length > 1) || hydro.dir[cur] < 0) break;

            cur = hydro.dir[cur];
        }

        if (cells.length < MIN_RIVER_CELLS) continue;

        for (const c of cells) isRiver[c] = 1;

        sources.push(best);
        rivers.push({ cells });
    }

    return rivers;
}

export const isLakeCell = (hydro: Hydrology, i: number) => hydro.lakeDepth[i] >= LAKE_DEPTH;
