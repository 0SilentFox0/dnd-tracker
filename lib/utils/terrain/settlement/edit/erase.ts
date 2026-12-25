import { dropOrphanGates } from '@/lib/utils/terrain/settlement/edit/gates';
import { distPoly, pip, polyD, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { GATE_REACH, GATE_SIZE, type Standing } from '@/lib/utils/terrain/settlement/oblique';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Settlement } from '@/types/terrain';

export interface EraseFilters {
    trees: boolean;
    roads: boolean;
    fields: boolean;
}

type Tagged = { g?: number; u?: 1 };

const GROUP_KEYS = [
    'houses',
    'decor',
    'docks',
    'boats',
    'bridges',
    'stalls',
    'uyards',
    'uplazas',
    'ubaileys',
    'uwalls',
    'ugates',
    'utowers',
    'roads',
    'yards',
    'paths',
    'fields',
    'towers',
] as const;

/** `r` is the effective erase radius in su (the tool passes its brush radius halved). */
export function eraseAt(
    s: Settlement,
    p: { x: number; y: number },
    r: number,
    filters: EraseFilters,
): { next: Settlement; hits: number } {
    const { x, y } = p;

    const gs = new Set<number>();

    const hit = new Set<object>();

    const mark = (it: Tagged & object) => {
        hit.add(it);

        if (it.g && it.u) gs.add(it.g);
    };

    const gh: Settlement['houses'] = [];

    for (const b of s.houses) {
        const near =
            b.kind === 'dome'
                ? Math.hypot(b.x - x, b.y - y) <= (b.r ?? 0) + r
                : partsOf(b).some((q) => polyD(rectCorners(q), x, y) <= r);

        if (near) {
            mark(b);
            gh.push(b);
        }
    }

    for (const d of s.decor) {
        const rad = d.t === 'windmill' ? 18 : d.t === 'grave' ? 2 : 6;

        if (Math.hypot(d.x - x, d.y - y) <= r + rad) mark(d);
    }

    for (const st of s.stalls) if (polyD(rectCorners(st), x, y) <= r) mark(st);

    for (const t of s.utowers) if (Math.hypot(t.x - x, t.y - y) <= r + t.r) mark(t);

    // a click on a gate removes the gate, not the wall it stands in
    const onGate = s.ugates.some((g) => Math.hypot(g.x - x, g.y - y) <= GATE_REACH);

    for (const w of s.uwalls) if (!onGate && distPoly(w.run, x, y) <= r + 5) mark(w);

    for (const g of s.ugates) if (Math.hypot(g.x - x, g.y - y) <= r + GATE_SIZE.w) mark(g);

    for (const d of s.docks) if (distPoly([d.a, d.b], x, y) <= r + d.w / 2) mark(d);

    for (const b of s.boats) if (Math.hypot(b.x - x, b.y - y) <= r + b.len / 2) mark(b);

    const treeHit = new Set<object>();

    if (filters.trees) for (const t of s.trees) if (Math.hypot(t.x - x, t.y - y) <= r + t.r * 0.5) treeHit.add(t);

    const roadHit: Settlement['roads'] = [];

    if (filters.roads) {
        for (const rd of s.roads) {
            if (distPoly(rd.pts, x, y) <= r + rd.w / 2) {
                roadHit.push(rd);
                hit.add(rd);
            }
        }
    }

    if (filters.fields) for (const f of s.fields) if (polyD(f.poly, x, y) <= r) hit.add(f);

    if (!hit.size && !treeHit.size) return { next: s, hits: 0 };

    let yards = s.yards;

    let paths = s.paths;

    for (const b of gh) {
        if (b.u) continue;

        yards = yards.filter((yd) => !pip(rectCorners(yd), b.x, b.y));
        paths = paths.filter((pp) => !(pp.pts.length === 2 && Math.hypot(pp.pts[1][0] - b.x, pp.pts[1][1] - b.y) < 1));
    }

    const gone = (it: Tagged & object) => hit.has(it) || Boolean(it.g && it.u && gs.has(it.g));

    const pre: Settlement = { ...s, yards, paths };

    const listOf = (k: (typeof GROUP_KEYS)[number]) => pre[k] as (Tagged & object)[];

    const kept = Object.fromEntries(GROUP_KEYS.filter((k) => listOf(k).some(gone)).map((k) => [k, listOf(k).filter((it) => !gone(it))])) as Partial<Settlement>;

    const next: Settlement = { ...pre, ...kept };

    if (treeHit.size || gs.size) {
        const kept = s.trees.filter((t) => !treeHit.has(t) && !(t.g && t.u && gs.has(t.g)));

        if (kept.length !== s.trees.length) next.trees = kept;
    }

    if (roadHit.length) {
        next.bridges = next.bridges.filter((b) => !roadHit.some((rd) => distPoly(rd.pts, b.x, b.y) < rd.w / 2 + 8));
    }

    return { next: dropOrphanGates(s, next), hits: hit.size + treeHit.size };
}

/** Point inside a picked object that `eraseAt` resolves to that object (generated walls and towers are not erasable). */
export function standingAnchor(it: Standing): { x: number; y: number } | null {
    switch (it.t) {
        case 'wall':
            return it.id === 0 ? null : { x: (it.a[0] + it.b[0]) / 2, y: (it.a[1] + it.b[1]) / 2 };
        default:
            return { x: it.o.x, y: it.o.y };
    }
}
