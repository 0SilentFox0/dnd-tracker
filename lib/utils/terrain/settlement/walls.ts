import { memoOn } from '@/lib/utils/common/memo-last';
import { segInt } from '@/lib/utils/terrain/settlement/geometry';
import { coastFns } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, STower } from '@/types/maps/terrain';

/** Wall towers this close to a placed gate would stand in its passage. */
export const GATE_CLEAR = 28;

/** The painter asks for these once for every tile, with another copy of the settlement each time. */
const WALL = ['wallPoly', 'opts', 'river'] as const;

const SHORE = [
    'wallPoly',
    'opts',
    'coast',
    'seedKey',
    'kind',
    'w',
    'h',
] as const;

export const wallRuns = memoOn<Settlement, (typeof SHORE)[number], Pt[][]>(
    SHORE,
    (s) => {
        const wp = s.wallPoly;

        if (!wp || !s.opts.wall) return [];

        const cf = coastFns(s);

        const inSea = (x: number, y: number) => {
            if (!cf) return false;

            const [u, v] = cf.toLocal(x, y);

            return v < cf.coastV(u) + 4;
        };

        const runs: Pt[][] = [];

        let run: Pt[] = [];

        for (let i = 0; i <= wp.length; i++) {
            const q = wp[i % wp.length];

            if (inSea(q[0], q[1])) {
                if (run.length > 1) runs.push(run);

                run = [];
            } else {
                run.push(q);
            }
        }

        if (run.length > 1) runs.push(run);

        if (runs.length > 1 && !inSea(wp[0][0], wp[0][1])) {
            const l = runs.pop()!;

            runs[0] = l.concat(runs[0].slice(1));
        }

        return runs;
    }
);

export interface RiverCrossing {
    x: number;
    y: number;
    ang: number;
}

export const riverCrossings = memoOn<
    Settlement,
    (typeof WALL)[number],
    RiverCrossing[]
>(WALL, (s) => {
    const wp = s.wallPoly;

    if (!wp || !s.opts.wall || !s.river) return [];

    const P = s.river.pts;

    const out: RiverCrossing[] = [];

    for (let i = 1; i < wp.length + 1; i++) {
        const a = wp[i - 1];

        const b = wp[i % wp.length];

        for (let j = 1; j < P.length; j++) {
            const h = segInt(a, b, P[j - 1], P[j]);

            if (h)
                out.push({
                    x: h.x,
                    y: h.y,
                    ang: Math.atan2(b[1] - a[1], b[0] - a[0]),
                });
        }
    }

    return out;
});

const TOWERS = [...WALL, ...SHORE, 'gates', 'gateIdx', 'ugates'] as const;

export const wallTowers = memoOn<Settlement, (typeof TOWERS)[number], STower[]>(
    TOWERS,
    (s) => {
        const wp = s.wallPoly;

        if (!wp || !s.opts.wall) return [];

        const out: STower[] = [];

        const rw = s.river ? s.river.w / 2 + 9 : 0;

        for (const h of riverCrossings(s)) {
            const dx = Math.cos(h.ang) * rw;

            const dy = Math.sin(h.ang) * rw;

            out.push(
                {
                    id: 0,
                    x: h.x - dx,
                    y: h.y - dy,
                    r: 9.5,
                    cone: true,
                    roof: 'slate',
                },
                {
                    id: 0,
                    x: h.x + dx,
                    y: h.y + dy,
                    r: 9.5,
                    cone: true,
                    roof: 'slate',
                }
            );
        }

        const cf = coastFns(s);

        wp.forEach((p, i) => {
            if (i % 2) return;

            if (
                s.gateIdx.some(
                    (g) =>
                        Math.abs(
                            ((g - i + wp.length * 1.5) % wp.length) -
                                wp.length * 0.5
                        ) < 1.5
                )
            )
                return;

            if (
                s.ugates.some(
                    (g) => Math.hypot(g.x - p[0], g.y - p[1]) < GATE_CLEAR
                )
            )
                return;

            if (cf) {
                const [u, v] = cf.toLocal(p[0], p[1]);

                if (v < cf.coastV(u) + 6) return;
            }

            out.push({
                id: 0,
                x: p[0],
                y: p[1],
                r: 9.5,
                cone: i % 4 === 0,
                roof: i % 8 === 0 ? 'terra' : 'slate',
            });
        });

        for (const g of s.gates) {
            const nx = -Math.sin(g.a);

            const ny = Math.cos(g.a);

            for (const sd of [-1, 1])
                out.push({
                    id: 0,
                    x: g.x + nx * sd * 17,
                    y: g.y + ny * sd * 17,
                    r: 11,
                    cone: true,
                    roof: 'slate',
                });
        }

        return out;
    }
);
