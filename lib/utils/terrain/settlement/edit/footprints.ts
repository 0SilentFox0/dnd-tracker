import { bbox, oct, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, SDock, Settlement } from '@/types/maps/terrain';

export type FootprintKind = 'b' | 'y' | 'p' | 'c' | 't' | 'd' | 's' | 'w' | 'k' | 'g';

export interface Footprint {
    poly: Pt[];
    bb: [number, number, number, number];
    k: FootprintKind;
}

export const BUNDLE_KEYS = [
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
    'trees',
    'roads',
] as const;

export type Bundle = Pick<Settlement, (typeof BUNDLE_KEYS)[number]>;

export type FootprintSource = Partial<
    Pick<Settlement, 'houses' | 'yards' | 'uyards' | 'uplazas' | 'ubaileys' | 'utowers' | 'towers' | 'decor' | 'stalls' | 'uwalls' | 'docks' | 'bridges' | 'greens' | 'gates'>
>;

export const dockRect = (d: SDock): Pt[] =>
    rectCorners({
        x: (d.a[0] + d.b[0]) / 2,
        y: (d.a[1] + d.b[1]) / 2,
        w: Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]),
        h: d.w,
        a: Math.atan2(d.b[1] - d.a[1], d.b[0] - d.a[0]),
    });

export function fpOfItems(L: FootprintSource): Footprint[] {
    const out: Footprint[] = [];

    const add = (poly: Pt[], k: FootprintKind) => out.push({ poly, bb: bbox(poly), k });

    for (const b of L.houses ?? []) {
        if (b.kind === 'dome') {
            add(oct(b.x, b.y, (b.r ?? 0) + 3), 'b');

            continue;
        }

        for (const p of partsOf(b)) add(rectCorners(p, p.cut ? 0.8 : 1.5), 'b');

        for (const q of b.post ?? []) if (q.t === 'apse') add(oct(q.x, q.y, q.r + 1), 'b');
    }

    for (const y of L.yards ?? []) add(rectCorners(y), 'y');

    for (const y of L.uyards ?? []) add(rectCorners(y), 'y');

    for (const p of L.uplazas ?? []) add(p.poly, 'p');

    for (const p of L.ubaileys ?? []) add(p.poly, 'c');

    for (const t of L.utowers ?? []) add(oct(t.x, t.y, t.r + 2.5), 't');

    for (const t of L.towers ?? []) add(oct(t.x, t.y, t.r + 2.5), 't');

    for (const d of L.decor ?? []) {
        const k = d.s || 1;

        const r = d.t === 'windmill' ? 24 * k : d.t === 'well' ? 9 * k : d.t === 'hay' ? 7 : d.t === 'forge' ? 6 : 0;

        if (r) add(oct(d.x, d.y, r), 'd');
    }

    for (const s of L.stalls ?? []) add(rectCorners(s, 1), 's');

    for (const w of L.uwalls ?? []) {
        for (let i = 1; i < w.run.length; i++) {
            const a = w.run[i - 1];

            const b = w.run[i];

            add(
                rectCorners({
                    x: (a[0] + b[0]) / 2,
                    y: (a[1] + b[1]) / 2,
                    w: Math.hypot(b[0] - a[0], b[1] - a[1]),
                    h: 13,
                    a: Math.atan2(b[1] - a[1], b[0] - a[0]),
                }),
                'w',
            );
        }
    }

    for (const d of L.docks ?? []) add(dockRect(d), 'k');

    for (const b of L.bridges ?? []) add(rectCorners({ x: b.x, y: b.y, w: b.l, h: b.w, a: b.a }), 'g');

    for (const g of L.greens ?? []) add(oct(g.x, g.y, g.r), 'g');

    for (const g of L.gates ?? []) add(oct(g.x, g.y, 20), 'g');

    return out;
}

const obstacleCache = new WeakMap<Settlement, Footprint[]>();

export function obstacles(s: Settlement): Footprint[] {
    let o = obstacleCache.get(s);

    if (!o) {
        o = fpOfItems(s).filter((f) => f.k !== 'c');
        obstacleCache.set(s, o);
    }

    return o;
}

export function emptyBundle(): Bundle {
    return {
        houses: [],
        decor: [],
        docks: [],
        boats: [],
        bridges: [],
        stalls: [],
        uyards: [],
        uplazas: [],
        ubaileys: [],
        uwalls: [],
        ugates: [],
        utowers: [],
        trees: [],
        roads: [],
    };
}

/** How far apart copies of a bundle stand side by side. */
export function bundleSpan(add: Bundle): number {
    const boxes = [...fpOfItems(add).map((f) => f.bb), ...(add.houses.length ? [] : add.trees.map((t) => [t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r]))];

    if (!boxes.length) return 0;

    const [x0, y0, x1, y1] = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i])));

    return Math.max(x1 - x0, y1 - y0);
}
