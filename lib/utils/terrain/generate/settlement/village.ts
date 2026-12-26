import { ROOFSETS } from '@/lib/constants/terrain/settlement';
import { clamp } from '@/lib/utils/common/clamp';
import { placeAlong, placeFarmsteads, placeFields, roadPath } from '@/lib/utils/terrain/generate/settlement/along';
import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import type { KindParams } from '@/lib/utils/terrain/generate/settlement/kinds';
import { placeChurch, placePond, placeWatermill, placeWindmill } from '@/lib/utils/terrain/generate/settlement/village-landmarks';
import { bridgesFor } from '@/lib/utils/terrain/generate/settlement/water';
import type { Pt } from '@/types/maps/terrain';

const TAU = Math.PI * 2;

const L2 = (g: GenCtx, v: number) => Math.max(v, Math.min(g.W, g.H) * 0.42);

interface Lanes {
    main: Pt[];
    branches: Pt[][];
    /** The middle of the village and the near crossroads. */
    hubs: Pt[];
}

function layLanes(g: GenCtx, kp: KindParams): Lanes {
    const { M, rr, ri, R, cx, cy, LL } = g;

    const hubs: Pt[] = [];

    const th = rr(0, TAU);

    const f = roadPath(g, [cx, cy], th, LL * 0.6, 0.9, rr(0, 40));

    const b = roadPath(g, [cx, cy], th + Math.PI, LL * 0.6, 0.9, rr(0, 40));

    const main = b.slice().reverse().concat(f.slice(1));

    M.roads.push({ id: g.id(), pts: main, w: 15, kind: 'dirt' });
    g.markLine(main, 15);
    hubs.push([cx, cy]);

    const branches: Pt[][] = [];

    const nb = ri(kp.branches[0], kp.branches[1]);

    for (let k = 0; k < nb; k++) {
        const idx = Math.floor(main.length * (0.2 + (0.6 * (k + R() * 0.7)) / nb));

        const p = main[idx];

        const q = main[Math.min(main.length - 1, idx + 2)];

        const t = Math.atan2(q[1] - p[1], q[0] - p[0]);

        const dir = t + (k % 2 ? 1 : -1) * (Math.PI / 2 + rr(-0.45, 0.45));

        const path = roadPath(g, p, dir, rr(160, 340), 1.2, rr(0, 40));

        if (path.length > 8) {
            branches.push(path);
            M.roads.push({ id: g.id(), pts: path, w: 11, kind: 'dirt' });
            g.markLine(path, 11);

            if (Math.hypot(p[0] - cx, p[1] - cy) < 360) hubs.push([p[0], p[1]]);
        }
    }

    for (const br of branches.slice()) {
        if (R() < 0.55 && br.length > 16) {
            const i = Math.floor(br.length * rr(0.4, 0.7));

            const p = br[i];

            const q = br[i + 1];

            const t = Math.atan2(q[1] - p[1], q[0] - p[0]);

            const path = roadPath(g, p, t + (R() < 0.5 ? 1 : -1) * (Math.PI / 2 + rr(-0.3, 0.3)), rr(70, 140), 1.4, rr(0, 40));

            if (path.length > 6) {
                branches.push(path);
                M.roads.push({ id: g.id(), pts: path, w: 8, kind: 'dirt' });
                g.markLine(path, 8);
            }
        }
    }

    return { main, branches, hubs };
}

function placeGreens(g: GenCtx, hubs: Pt[]): void {
    const { M } = g;

    const g0 = hubs[0];

    g.markCircle(g0[0], g0[1], 27);
    M.greens.push({ id: g.id(), x: g0[0], y: g0[1], r: 25 });
    M.decor.push({ id: g.id(), t: 'well', x: g0[0], y: g0[1] });

    if (hubs.length > 2) {
        const g1 = hubs[2];

        if (!g.blocked(g1[0] + 22, g1[1] + 22)) {
            g.markCircle(g1[0] + 25, g1[1] + 25, 15);
            M.greens.push({ id: g.id(), x: g1[0] + 25, y: g1[1] + 25, r: 13 });
        }
    }
}

function placeHouses(g: GenCtx, kp: KindParams, lanes: Pt[][], hubs: Pt[]): void {
    const { cx, cy } = g;

    const dHub = (x: number, y: number) => {
        let m = 1e9;

        for (const h of hubs) m = Math.min(m, Math.hypot(x - h[0], y - h[1]));

        return m;
    };

    let total = 0;

    for (const path of lanes) {
        total += placeAlong(g, path, {
            sp: [19, 29],
            off: [10, 14],
            size: [26, 38, 17, 24],
            yb: 12,
            prob: (x, y) => clamp(1.55 - dHub(x, y) / 170, 0.28, 1),
            max: kp.houseCap - total,
            filter: (x, y) => Math.hypot(x - cx, y - cy) < 470,
            set: ROOFSETS.village,
            hipP: 0.18,
            bigP: 0.1,
            barns: true,
            yards: true,
            wings: true,
            paths: true,
            sheds: true,
        });
    }

    for (const path of lanes.slice(0, 3)) {
        total += placeAlong(g, path, {
            sp: [34, 50],
            off: [48, 58],
            size: [20, 28, 14, 19],
            yb: 8,
            prob: (x, y) => Math.max(0.1, 0.9 - dHub(x, y) / 200),
            max: kp.rearCap - total,
            filter: (x, y) => Math.hypot(x - cx, y - cy) < 380,
            set: ROOFSETS.village,
            hipP: 0.1,
            bigP: 0.05,
            barns: false,
            yards: true,
            wings: false,
            paths: false,
            sheds: false,
        });
    }
}

export function buildVillage(g: GenCtx, kp: KindParams): void {
    const { ri, R } = g;

    const { main, branches, hubs } = layLanes(g, kp);

    const lanes = [main, ...branches];

    placeGreens(g, hubs);

    if (kp.churchP >= 1 || R() < kp.churchP) placeChurch(g, hubs, main);

    placeHouses(g, kp, lanes, hubs);
    placeFields(g, ri(kp.fields[0], kp.fields[1]), 200, L2(g, 520), null);
    placeFarmsteads(g, ri(kp.farmsteads[0], kp.farmsteads[1]), 330, 560, null);
    placePond(g);

    for (const path of lanes) bridgesFor(g, path, 13);

    placeWatermill(g);
    placeWindmill(g);
}
