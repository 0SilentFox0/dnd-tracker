import { HT_SU, OBLIQUE_LIFT, WALL_SEGMENT_SU } from '@/lib/constants/terrain/settlement';
import { wallRuns, wallTowers } from '@/lib/utils/canvas/terrain/settlement/fortif';
import { area, oct, pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, SBuilding, SDecor, Settlement, SGate, SPart, SStall, STower, STree } from '@/types/terrain';

export { DEFAULT_SETTLEMENT_LOOK, renderLookOf, settlementLookOf } from '@/lib/constants/terrain/settlement';

export const liftSu = (ht: number): number => ht * HT_SU * OBLIQUE_LIFT;

export const GATE_SIZE = { w: 14, h: 34 } as const;

/** Reach of a gatehouse with its flank towers for picking, su. */
export const GATE_REACH = 23;

export const WALL_HT = 1.5;

export const GATE_HT = 2.3;

/** Rise of the gatehouse roof, su. */
export const GATE_ROOF = 9;

export const TOWER_HT = 2.2;

/** Screen rise of a roof ridge above the eaves of one part. */
export const roofRiseSu = (part: Pick<SPart, 'w' | 'h' | 'pyr'>): number => (Math.min(part.w, part.h) / 2) * (part.pyr ? 1.05 : 0.85);

export function visibleWalls(corners: Pt[]): [Pt, Pt][] {
    const sign = area(corners) >= 0 ? 1 : -1;

    const out: [Pt, Pt][] = [];

    for (let i = 0; i < corners.length; i++) {
        const a = corners[i];

        const b = corners[(i + 1) % corners.length];

        // Outward normal is (dy, -dx) for a positive-area polygon.
        const ny = -sign * (b[0] - a[0]);

        if (ny > 1e-6) out.push([a, b]);
    }

    return out;
}

interface StandingBase {
    id: number;
    baseY: number;
}

export type Standing =
    | (StandingBase & { t: 'house'; o: SBuilding })
    | (StandingBase & { t: 'tower'; o: STower })
    | (StandingBase & { t: 'wall'; seg: number; a: Pt; b: Pt })
    | (StandingBase & { t: 'gate'; o: SGate })
    | (StandingBase & { t: 'tree'; o: STree })
    | (StandingBase & { t: 'decor'; o: SDecor })
    | (StandingBase & { t: 'stall'; o: SStall });

type Distribute<T> = T extends unknown ? Omit<T, 'baseY'> : never;

/** `pick` (optional) replaces `foot` for the click silhouette only; `foot` keeps the painter order. */
type Foot = { foot: Pt[]; lift: number; pick?: Pt[] };

/** Painted tree reach above the trunk foot and half-width, in units of r (painted/props.ts). */
export const TREE_REACH: Record<STree['sp'], { up: number; half: number }> = {
    pine: { up: 2.25, half: 1.05 },
    poplar: { up: 3.3, half: 1.05 },
    willow: { up: 2.6, half: 1.3 },
    bush: { up: 1.8, half: 1.4 },
    birch: { up: 2.7, half: 1.25 },
    oak: { up: 2.85, half: 1.4 },
    fruit: { up: 2.85, half: 1.4 },
};

export const TOWER_CONE_RISE = 2.1;

const maxY = (p: Pt[]) => p.reduce((m, q) => Math.max(m, q[1]), -Infinity);

function houseFoot(b: SBuilding): Foot {
    if (b.kind === 'dome') return { foot: oct(b.x, b.y, (b.r ?? 17) + 2), lift: liftSu(b.ht || 1) };

    const parts = partsOf(b);

    const foot = parts.flatMap((q) => rectCorners(q));

    let lift = 0;

    for (const q of parts) lift = Math.max(lift, liftSu(q.ht || b.ht || 1) + roofRiseSu(q));

    for (const q of b.post ?? []) {
        if (q.t === 'cone') foot.push(...oct(q.x, q.y, q.r));

        lift = Math.max(lift, liftSu(b.ht || 1) + q.r * 1.6);
    }

    return { foot, lift };
}

function footOf(it: Standing): Foot {
    switch (it.t) {
        case 'house':
            return houseFoot(it.o);
        case 'tower':
            return { foot: oct(it.o.x, it.o.y, it.o.r), lift: liftSu(TOWER_HT) + (it.o.cone || it.o.roof ? it.o.r * TOWER_CONE_RISE : 0), pick: oct(it.o.x, it.o.y, it.o.r * (it.o.cone || it.o.roof ? 1.15 : 1)) };
        case 'wall': {
            const nx = it.b[1] - it.a[1];

            const ny = it.a[0] - it.b[0];

            const l = Math.hypot(nx, ny) || 1;

            const h = 5.5;

            const d: Pt = [(nx / l) * h, (ny / l) * h];

            return { foot: [[it.a[0] + d[0], it.a[1] + d[1]], [it.b[0] + d[0], it.b[1] + d[1]], [it.b[0] - d[0], it.b[1] - d[1]], [it.a[0] - d[0], it.a[1] - d[1]]], lift: liftSu(WALL_HT) };
        }

        case 'gate':
            return { foot: rectCorners({ x: it.o.x, y: it.o.y, ...GATE_SIZE, a: it.o.a }), lift: liftSu(GATE_HT) + GATE_ROOF };
        case 'tree': {
            const { up, half } = TREE_REACH[it.o.sp] ?? TREE_REACH.oak;

            const r = it.o.r;

            return { foot: oct(it.o.x, it.o.y, r * 0.5), lift: up * r, pick: [[it.o.x - half * r, it.o.y + 0.1 * r], [it.o.x + half * r, it.o.y + 0.1 * r]] };
        }

        case 'decor':
            return { foot: oct(it.o.x, it.o.y, 6 * (it.o.s || 1)), lift: it.o.t === 'windmill' ? 40 : 5 };
        case 'stall':
            return { foot: rectCorners(it.o), lift: 5 };
    }
}

/** Half of the wall stretch a gatehouse and its two towers replace, su. */
const GATE_HALF = 25;

/** Pieces of `a`-`b` outside the gates: a wall drawn through a gatehouse would cover it on slanted runs. */
function outsideGates(a: Pt, b: Pt, gates: readonly SGate[]): [Pt, Pt][] {
    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const l2 = dx * dx + dy * dy;

    if (!l2) return [];

    let free: [number, number][] = [[0, 1]];

    for (const g of gates) {
        const mid = ((g.x - a[0]) * dx + (g.y - a[1]) * dy) / l2;

        const off = Math.hypot(a[0] + dx * mid - g.x, a[1] + dy * mid - g.y);

        // walls further off only pass by the gate
        if (off > GATE_SIZE.w / 2) continue;

        const half = Math.sqrt((GATE_HALF * GATE_HALF - off * off) / l2);

        free = free.flatMap(([from, to]) =>
            ([[from, Math.min(to, mid - half)], [Math.max(from, mid + half), to]] as [number, number][]).filter(([u, v]) => v - u > 1e-6),
        );
    }

    return free.map(([u, v]) => [[a[0] + dx * u, a[1] + dy * u], [a[0] + dx * v, a[1] + dy * v]]);
}

export const shownGates = (s: Settlement): SGate[] => [...(s.wallPoly && s.opts.wall ? s.gates : []), ...s.ugates];

export function wallSegments(s: Settlement): { id: number; seg: number; a: Pt; b: Pt }[] {
    const out: { id: number; seg: number; a: Pt; b: Pt }[] = [];

    const gates = shownGates(s);

    const addRun = (id: number, run: Pt[], seg0: number): number => {
        let seg = seg0;

        for (const [a, b] of run.slice(1).flatMap((q, i) => outsideGates(run[i], q, gates))) {
            const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / WALL_SEGMENT_SU));

            for (let k = 0; k < n; k++) {
                out.push({
                    id,
                    seg: seg++,
                    a: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
                    b: [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n],
                });
            }
        }

        return seg;
    };

    let seg = 0;

    for (const r of wallRuns(s)) seg = addRun(0, r, seg);

    if (s.castle) addRun(0, s.castle.poly.concat([s.castle.poly[0]]), seg);

    for (const w of s.uwalls) addRun(w.id, w.run, 0);

    return out;
}

const KIND_ORDER = { house: 0, wall: 1, tower: 2, gate: 3, tree: 4, decor: 5, stall: 6 } as const;

export function standingList(s: Settlement): Standing[] {
    const list: Standing[] = [];

    const put = (it: Distribute<Standing>) => {
        const full = { ...it, baseY: 0 } as Standing;

        full.baseY = maxY(footOf(full).foot);
        list.push(full);
    };

    for (const b of s.houses) put({ t: 'house', id: b.id, o: b });

    for (const w of wallSegments(s)) put({ t: 'wall', id: w.id, seg: w.seg, a: w.a, b: w.b });

    const towers = [...wallTowers(s), ...s.towers.filter((t) => t.castle), ...s.utowers];

    for (const t of towers) put({ t: 'tower', id: t.id, o: t });

    for (const g of shownGates(s)) put({ t: 'gate', id: g.id, o: g });

    for (const t of s.trees) put({ t: 'tree', id: t.id, o: t });

    for (const d of s.decor) put({ t: 'decor', id: d.id, o: d });

    for (const t of s.stalls) put({ t: 'stall', id: t.id, o: t });

    return list.sort((a, b) => a.baseY - b.baseY || KIND_ORDER[a.t] - KIND_ORDER[b.t] || a.id - b.id);
}

function hull(points: Pt[]): Pt[] {
    const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);

    if (pts.length < 3) return pts;

    const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

    const half = (src: Pt[]) => {
        const h: Pt[] = [];

        for (const p of src) {
            while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();

            h.push(p);
        }

        h.pop();

        return h;
    };

    return half(pts).concat(half(pts.slice().reverse()));
}

export function silhouette(it: Standing): Pt[] {
    const { foot, lift, pick } = footOf(it);

    const base = pick ?? foot;

    return hull(base.concat(base.map((q): Pt => [q[0], q[1] - lift])));
}

export function pickStanding(s: Settlement, p: Pt): Standing | null {
    const list = standingList(s);

    for (let i = list.length - 1; i >= 0; i--) {
        const poly = silhouette(list[i]);

        if (poly.length >= 3 && pip(poly, p[0], p[1])) return list[i];
    }

    return null;
}
