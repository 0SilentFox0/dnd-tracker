export type Pt = [number, number];

export function catmullRom(pts: readonly Pt[], segments: number): Pt[] {
    if (pts.length < 2) return pts.map((p) => [p[0], p[1]]);

    const n = Math.max(1, Math.floor(segments));

    const out: Pt[] = [[pts[0][0], pts[0][1]]];

    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];

        const p1 = pts[i];

        const p2 = pts[i + 1];

        const p3 = pts[Math.min(pts.length - 1, i + 2)];

        for (let s = 1; s <= n; s++) {
            const t = s / n;

            const t2 = t * t;

            const t3 = t2 * t;

            const at = (k: 0 | 1) =>
                0.5 *
                (2 * p1[k] +
                    (-p0[k] + p2[k]) * t +
                    (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
                    (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);

            out.push(s === n ? [p2[0], p2[1]] : [at(0), at(1)]);
        }
    }

    return out;
}
