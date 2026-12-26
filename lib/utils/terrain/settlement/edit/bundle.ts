import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { TAU } from '@/lib/utils/terrain/settlement/edit/constants';
import * as civic from '@/lib/utils/terrain/settlement/edit/factories-civic';
import * as home from '@/lib/utils/terrain/settlement/edit/factories-home';
import * as works from '@/lib/utils/terrain/settlement/edit/factories-works';
import {
    type Factory,
    type FactoryCtx,
    type PlaceOptions,
    tempIds,
    ui,
} from '@/lib/utils/terrain/settlement/edit/factory-kit';
import {
    type Bundle,
    emptyBundle,
    fpOfItems,
} from '@/lib/utils/terrain/settlement/edit/footprints';
import { gate } from '@/lib/utils/terrain/settlement/edit/gates';
import type { PaintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import type { PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';
import { nearRoad, waterD } from '@/lib/utils/terrain/settlement/edit/queries';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { catmull, segInt } from '@/lib/utils/terrain/settlement/geometry';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Pt, Settlement } from '@/types/maps/terrain';

export type { Bundle, PlaceOptions };

const FACTORIES: Partial<Record<PaletteId, Factory>> = {
    mix: home.mix,
    hs: home.hs,
    hl: home.hl,
    hL: home.hL,
    farm: home.farm,
    tavern: home.tavern,
    smith: home.smith,
    shops: home.shops,
    well: home.well,
    tree: home.tree,
    church: civic.church,
    cathedral: civic.cathedral,
    temple: civic.temple,
    hall: civic.hall,
    castle: civic.castle,
    windmill: works.windmill,
    tower: works.tower,
    gate,
    watermill: works.watermill,
    dock: works.dock,
};

const seeded = (seed: number) => mulberry32(seed >>> 0 || 1);

export interface BundleExtra {
    seed: number;
    cluster?: boolean;
    dir?: number;
    painted?: PaintedShore | null;
}

export function makeBundle(
    s: Settlement,
    id: PaletteId,
    x: number,
    y: number,
    opt: PlaceOptions,
    o: BundleExtra
): Bundle | null {
    const make = FACTORIES[id];

    if (!make) return null;

    const flags = PALETTE_FLAGS[id];

    const one = (px: number, py: number, a: number): Bundle | null => {
        const ctx: FactoryCtx = {
            s,
            painted: o.painted,
            rng: seeded(o.seed),
            opt,
            nextId: tempIds(),
        };

        return make(ctx, px, py, a, opt.size);
    };

    const nr = flags.noalign ? null : nearRoad(s, x, y, 100);

    let a = opt.rot + (nr ? nr.a : (o.dir ?? 0));

    if (o.cluster) {
        const r = seeded(o.seed + 7);

        a += -0.2 + 0.4 * r() + (r() < 0.12 ? Math.PI / 2 : 0);
    }

    let add = one(x, y, a);

    if (add && nr && flags.snap && (!o.cluster || seeded(o.seed + 9)() < 0.7)) {
        let best: { cand: Bundle; px: number; py: number } | null = null;

        for (const sg of [1, -1]) {
            const nx = nr.nx * sg;

            const ny = nr.ny * sg;

            let ext = 0;

            for (const f of fpOfItems(add)) {
                if (f.k !== 'y' && f.k !== 'b') continue;

                for (const p of f.poly)
                    ext = Math.max(ext, (p[0] - x) * -nx + (p[1] - y) * -ny);
            }

            const want = nr.r.w / 2 + ext + 1.5;

            if (sg > 0 && nr.d >= want + 18) break;

            const px = nr.x + nx * want;

            const py = nr.y + ny * want;

            const cand = one(px, py, a);

            if (!cand) continue;

            if (!validate(s, cand, o.painted)) {
                best = { cand, px, py };

                break;
            }

            if (!best) best = { cand, px, py };
        }

        if (best) add = best.cand;
    }

    return add;
}

export function wallBundle(s: Settlement, a: Pt, b: Pt): Bundle {
    const add = emptyBundle();

    const nextId = tempIds();

    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

    add.uwalls.push({ id: nextId(), run: [a, b] });

    const n = Math.max(1, Math.round(L / 70));

    for (let i = 0; i <= n; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / n;

        const y = a[1] + ((b[1] - a[1]) * i) / n;

        if (
            s.utowers.some((t) => Math.hypot(t.x - x, t.y - y) < 10) ||
            add.utowers.some((t) => Math.hypot(t.x - x, t.y - y) < 10)
        )
            continue;

        add.utowers.push({
            id: nextId(),
            x,
            y,
            r: 9.5,
            cone: i % 2 === 0,
            roof: i % 3 === 0 ? 'terra' : 'slate',
        });
    }

    return add;
}

export function roadBundle(
    s: Settlement,
    raw: Pt[],
    road: PlaceOptions['road']
): Bundle {
    const add = emptyBundle();

    const nextId = tempIds();

    const kind = road === 'street' ? 'street' : 'dirt';

    const w = road === 'path' ? 6 : road === 'street' ? 15 : 11;

    const pts: Pt[] = [raw[0]];

    for (const p of raw.slice(1, -1)) {
        if (
            Math.hypot(
                p[0] - pts[pts.length - 1][0],
                p[1] - pts[pts.length - 1][1]
            ) >= 14
        )
            pts.push(p);
    }

    pts.push(raw[raw.length - 1]);

    const P = pts.length >= 3 ? catmull(pts, 6) : pts;

    add.roads.push({ id: nextId(), pts: P, w, kind });

    if (s.river) {
        let found = 0;

        const R = s.river.pts;

        for (let i = 1; i < P.length && found < 2; i++) {
            for (let j = 1; j < R.length; j++) {
                const h = segInt(P[i - 1], P[i], R[j - 1], R[j]);

                if (h) {
                    add.bridges.push({
                        id: nextId(),
                        x: h.x,
                        y: h.y,
                        a: Math.atan2(
                            P[i][1] - P[i - 1][1],
                            P[i][0] - P[i - 1][0]
                        ),
                        w: w * 0.75 + 4,
                        l: s.river.w + 24,
                    });

                    found++;
                    i += 6;

                    break;
                }
            }
        }
    }

    return add;
}

export function dockFree(
    s: Settlement,
    a: Pt,
    b: Pt,
    rng: () => number,
    painted?: PaintedShore | null
): Bundle {
    const add = emptyBundle();

    const nextId = tempIds();

    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

    add.docks.push({ id: nextId(), a, b, w: 6.5 });

    if (waterD(s, b[0], b[1], painted) < -4 && L > 28) {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);

        const ctx: FactoryCtx = {
            s,
            rng,
            opt: {
                rot: 0,
                size: 1,
                yards: false,
                roof: 'auto',
                shape: 'auto',
                road: 'dirt',
                dens: 0,
                rad: 0,
            },
            nextId,
        };

        add.boats.push({
            id: nextId(),
            x: a[0] + (b[0] - a[0]) * 0.6 - Math.sin(ang) * 11,
            y: a[1] + (b[1] - a[1]) * 0.6 + Math.cos(ang) * 11,
            a: ang,
            len: 13,
            sail: false,
            hue: ui(ctx, 0, 360),
        });
    }

    return add;
}

export function clusterTick(
    s: Settlement,
    id: PaletteId,
    p: { x: number; y: number },
    opt: PlaceOptions,
    dir: number,
    rng: () => number,
    painted?: PaintedShore | null
): Bundle[] {
    const K = 1 + Math.floor(opt.dens * 3);

    const mind = (58 - 34 * opt.dens) * Math.sqrt(opt.size);

    const out: Bundle[] = [];

    let cur = s;

    for (let k = 0; k < K; k++) {
        for (let t = 0; t < 18; t++) {
            const ang = rng() * TAU;

            const rr = opt.rad * Math.sqrt(rng());

            const qx = p.x + Math.cos(ang) * rr;

            const qy = p.y + Math.sin(ang) * rr;

            if (
                id !== 'tree' &&
                cur.houses.some(
                    (h) =>
                        (h.kind === 'house' || h.kind === 'barn') &&
                        Math.hypot(h.x - qx, h.y - qy) < mind
                )
            )
                continue;

            const add = makeBundle(cur, id, qx, qy, opt, {
                cluster: true,
                seed: 1 + Math.floor(rng() * 1e9),
                dir,
                painted,
            });

            if (add && !validate(cur, add, painted)) {
                out.push(add);

                cur = commitBundle(cur, add);

                break;
            }
        }
    }

    return out;
}
