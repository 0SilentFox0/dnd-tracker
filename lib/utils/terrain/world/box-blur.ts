/** The part of a picture that may hold something; everywhere else it is exactly 0. */
export interface Extent {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

interface Picture {
    w: number;
    h: number;
    /** Half the box: it covers `2 * r + 1` points; past the edge the picture goes on with its last point. */
    r: number;
}

// The two passes are the classic running sum, and their order of additions is part of the result: maps are compared byte by byte.

/** Blurs along x; the rows go four at a time, each with a sum of its own. */
export function boxRows(src: Float32Array, dst: Float32Array, { w, r }: Picture, area: Extent): Extent {
    const inv = 1 / (2 * r + 1);

    const from = Math.max(0, area.x0 - r);

    const to = Math.min(w, area.x1 + r);

    const last = w - 1;

    let tail = false;

    const start = (row: number): number => {
        if (from > 0) return 0;

        let acc = src[row] * r;

        for (let k = 0; k < r; k++) acc += src[row + Math.min(k, last)];

        return acc;
    };

    /** What is left of a sum after rounding goes on to the end of the row. */
    const finish = (row: number, acc: number): void => {
        if (to === w || acc === 0) return;

        tail = true;
        dst.fill(acc * inv, row + to, row + w);
    };

    let y = area.y0;

    for (; y + 4 <= area.y1; y += 4) {
        const r0 = y * w;

        const r1 = r0 + w;

        const r2 = r1 + w;

        const r3 = r2 + w;

        let a0 = start(r0);

        let a1 = start(r1);

        let a2 = start(r2);

        let a3 = start(r3);

        for (let i = from; i < to; i++) {
            const add = i + r > last ? last : i + r;

            const sub = i > r ? i - r : 0;

            a0 += src[r0 + add];
            a1 += src[r1 + add];
            a2 += src[r2 + add];
            a3 += src[r3 + add];
            dst[r0 + i] = a0 * inv;
            dst[r1 + i] = a1 * inv;
            dst[r2 + i] = a2 * inv;
            dst[r3 + i] = a3 * inv;
            a0 -= src[r0 + sub];
            a1 -= src[r1 + sub];
            a2 -= src[r2 + sub];
            a3 -= src[r3 + sub];
        }

        finish(r0, a0);
        finish(r1, a1);
        finish(r2, a2);
        finish(r3, a3);
    }

    for (; y < area.y1; y++) {
        const row = y * w;

        let acc = start(row);

        for (let i = from; i < to; i++) {
            acc += src[row + (i + r > last ? last : i + r)];
            dst[row + i] = acc * inv;
            acc -= src[row + (i > r ? i - r : 0)];
        }

        finish(row, acc);
    }

    return { ...area, x0: from, x1: tail ? w : to };
}

/** Blurs along y, row by row with a sum per column, so the memory is read in order. */
export function boxColumns(src: Float32Array, dst: Float32Array, { w, h, r }: Picture, area: Extent): Extent {
    const inv = 1 / (2 * r + 1);

    const { x0, x1 } = area;

    const from = Math.max(0, area.y0 - r);

    const to = Math.min(h, area.y1 + r);

    const sums = new Float64Array(w);

    if (from === 0) {
        for (let x = x0; x < x1; x++) sums[x] = src[x] * r;

        for (let k = 0; k < r; k++) {
            const row = Math.min(k, h - 1) * w;

            for (let x = x0; x < x1; x++) sums[x] += src[row + x];
        }
    }

    for (let y = from; y < to; y++) {
        const row = y * w;

        const add = Math.min(y + r, h - 1) * w;

        const sub = Math.max(y - r, 0) * w;

        for (let x = x0; x < x1; x++) {
            const sum = sums[x] + src[add + x];

            dst[row + x] = sum * inv;
            sums[x] = sum - src[sub + x];
        }
    }

    // what is left of the sums after rounding goes on to the last row
    if (to === h || sums.every((sum) => sum === 0)) return { ...area, y0: from, y1: to };

    for (let y = to; y < h; y++) for (let x = x0; x < x1; x++) dst[y * w + x] = sums[x] * inv;

    return { ...area, y0: from, y1: h };
}

/** Null when there is nothing but zeros. */
export function extentOf(src: Float32Array, w: number, h: number): Extent | null {
    let x0 = w;

    let x1 = 0;

    let y0 = h;

    let y1 = 0;

    for (let y = 0; y < h; y++) {
        const row = y * w;

        let first = 0;

        while (first < w && src[row + first] === 0) first++;

        if (first === w) continue;

        let last = w - 1;

        while (last >= x1 && src[row + last] === 0) last--;

        if (y < y0) y0 = y;

        y1 = y + 1;

        if (first < x0) x0 = first;

        if (last >= x1) x1 = last + 1;
    }

    return y1 > 0 ? { x0, y0, x1, y1 } : null;
}
