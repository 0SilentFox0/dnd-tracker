/** Where the rows of a picture may hold something, `from` to before `to`; everywhere else it is exactly 0. */
export interface Spans {
    from: Int32Array;
    to: Int32Array;
}

interface Picture {
    w: number;
    h: number;
    /** Half the box: it covers `2 * r + 1` points; past the edge the picture goes on with its last point. */
    r: number;
}

// The two passes are the classic running sum, and their order of additions is part of the result: maps are compared byte by byte.
// What is left of a sum after rounding goes on to the end of its line, so a line is done only where its sum is exactly 0.

export const emptySpans = (h: number): Spans => ({ from: new Int32Array(h), to: new Int32Array(h) });

/** What the rows `first` to `last` cover together; `from >= to` = nothing. */
function hullOf(spans: Spans, first: number, last: number): [from: number, to: number] {
    let from = Infinity;

    let to = 0;

    for (let y = first; y <= last; y++) {
        if (spans.from[y] >= spans.to[y]) continue;

        from = Math.min(from, spans.from[y]);
        to = Math.max(to, spans.to[y]);
    }

    return [from, to];
}

/** Blurs along x; the rows go four at a time, each with a sum of its own. */
export function boxRows(src: Float32Array, dst: Float32Array, { w, h, r }: Picture, spans: Spans): Spans {
    const out = emptySpans(h);

    const inv = 1 / (2 * r + 1);

    const last = w - 1;

    const start = (row: number, from: number): number => {
        if (from > 0) return 0;

        let acc = src[row] * r;

        for (let k = 0; k < r; k++) acc += src[row + Math.min(k, last)];

        return acc;
    };

    const finish = (y: number, acc: number, to: number): void => {
        if (acc === 0 && spans.from[y] >= spans.to[y]) return;

        const row = y * w;

        out.from[y] = Math.max(0, spans.from[y] - r);
        out.to[y] = acc === 0 ? Math.min(w, spans.to[y] + r) : w;

        if (acc !== 0) dst.fill(acc * inv, row + to, row + w);
    };

    let y = 0;

    for (; y + 4 <= h; y += 4) {
        const [first, end] = hullOf(spans, y, y + 3);

        if (first >= end) continue;

        const from = Math.max(0, first - r);

        const to = Math.min(w, end + r);

        const r0 = y * w;

        const r1 = r0 + w;

        const r2 = r1 + w;

        const r3 = r2 + w;

        let a0 = start(r0, from);

        let a1 = start(r1, from);

        let a2 = start(r2, from);

        let a3 = start(r3, from);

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

        finish(y, a0, to);
        finish(y + 1, a1, to);
        finish(y + 2, a2, to);
        finish(y + 3, a3, to);
    }

    for (; y < h; y++) {
        if (spans.from[y] >= spans.to[y]) continue;

        const row = y * w;

        const from = Math.max(0, spans.from[y] - r);

        const to = Math.min(w, spans.to[y] + r);

        let acc = start(row, from);

        for (let i = from; i < to; i++) {
            acc += src[row + (i + r > last ? last : i + r)];
            dst[row + i] = acc * inv;
            acc -= src[row + (i > r ? i - r : 0)];
        }

        finish(y, acc, to);
    }

    return out;
}

/** Blurs along y, row by row with a sum per column, so the memory is read in order. */
export function boxColumns(src: Float32Array, dst: Float32Array, { w, h, r }: Picture, spans: Spans): Spans {
    const out = emptySpans(h);

    const inv = 1 / (2 * r + 1);

    const sums = new Float64Array(w);

    // the columns whose sum is not 0 or still has something to give back
    let [from, to] = hullOf(spans, 0, Math.min(r, h) - 1);

    for (let x = from; x < to; x++) sums[x] = src[x] * r;

    for (let k = 0; k < r; k++) {
        const row = Math.min(k, h - 1) * w;

        for (let x = from; x < to; x++) sums[x] += src[row + x];
    }

    for (let y = 0; y < h; y++) {
        const add = Math.min(y + r, h - 1);

        if (spans.from[add] < spans.to[add]) {
            from = Math.min(from, spans.from[add]);
            to = Math.max(to, spans.to[add]);
        }

        if (from >= to) continue;

        const row = y * w;

        const plus = add * w;

        const minus = Math.max(y - r, 0) * w;

        for (let x = from; x < to; x++) {
            const sum = sums[x] + src[plus + x];

            dst[row + x] = sum * inv;
            sums[x] = sum - src[minus + x];
        }

        out.from[y] = from;
        out.to[y] = to;

        const [first, end] = hullOf(spans, Math.max(0, y - r + 1), add);

        while (from < to && from < first && sums[from] === 0) from++;

        while (to > from && to > end && sums[to - 1] === 0) to--;

        if (from >= to) [from, to] = [Infinity, 0];
    }

    return out;
}

/** Null when there is nothing but zeros. */
export function spansOf(src: Float32Array, w: number, h: number): Spans | null {
    const out = emptySpans(h);

    let any = false;

    for (let y = 0; y < h; y++) {
        const row = y * w;

        let first = 0;

        while (first < w && src[row + first] === 0) first++;

        if (first === w) continue;

        let last = w - 1;

        while (src[row + last] === 0) last--;

        out.from[y] = first;
        out.to[y] = last + 1;
        any = true;
    }

    return any ? out : null;
}
