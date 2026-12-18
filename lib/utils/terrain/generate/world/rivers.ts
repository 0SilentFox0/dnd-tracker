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

class MinHeap {
    private keys: number[] = [];
    private vals: number[] = [];

    get size() {
        return this.keys.length;
    }

    push(key: number, val: number) {
        let i = this.keys.length;

        this.keys.push(key);
        this.vals.push(val);

        while (i > 0) {
            const parent = (i - 1) >> 1;

            if (this.less(parent, i)) break;

            this.swap(parent, i);
            i = parent;
        }
    }

    pop(): number {
        const top = this.vals[0];

        const lastKey = this.keys.pop() as number;

        const lastVal = this.vals.pop() as number;

        if (this.keys.length > 0) {
            this.keys[0] = lastKey;
            this.vals[0] = lastVal;

            let i = 0;

            for (;;) {
                const l = 2 * i + 1;

                const r = l + 1;

                let s = i;

                if (l < this.keys.length && this.less(l, s)) s = l;

                if (r < this.keys.length && this.less(r, s)) s = r;

                if (s === i) break;

                this.swap(s, i);
                i = s;
            }
        }

        return top;
    }

    private less(a: number, b: number) {
        return this.keys[a] < this.keys[b] || (this.keys[a] === this.keys[b] && this.vals[a] < this.vals[b]);
    }

    private swap(a: number, b: number) {
        [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
        [this.vals[a], this.vals[b]] = [this.vals[b], this.vals[a]];
    }
}

/** Priority-flood depression filling (Barnes et al.) with flow directions towards the sea. */
export function priorityFlood(heights: Float32Array, grid: Grid): Hydrology {
    const n = grid.w * grid.h;

    const fill = new Float32Array(n);

    const dir = new Int32Array(n).fill(-1);

    const done = new Uint8Array(n);

    const heap = new MinHeap();

    for (let i = 0; i < n; i++) {
        if (heights[i] <= SEA_LEVEL) {
            fill[i] = heights[i];
            done[i] = 1;
            heap.push(heights[i], i);
        }
    }

    while (heap.size > 0) {
        const cur = heap.pop();

        const cx = cur % grid.w;

        const cy = (cur - cx) / grid.w;

        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const nx = cx + dx;

                const ny = cy + dy;

                if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) continue;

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

/** Upstream cell count per cell (itself included); `fill` strictly rises away from the sea, so a descending sweep visits sources first. */
export function flowAccumulation(hydro: Hydrology): Float32Array {
    const n = hydro.fill.length;

    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => hydro.fill[b] - hydro.fill[a]);

    const flow = new Float32Array(n).fill(1);

    for (const i of order) {
        const to = hydro.dir[i];

        if (to >= 0) flow[to] += flow[i];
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
