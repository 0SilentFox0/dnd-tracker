import { distToPolyline, ellipseRadius, inEllipse, type Region, smoothNoise } from '@/lib/utils/terrain/generate/location/geo';
import { type LocationParams, type Rng, rrange } from '@/lib/utils/terrain/generate/location/params';
import type { Pt } from '@/lib/utils/terrain/paths/spline';
import type { TerrainPath } from '@/types/terrain';

export interface RoadContext {
    size: { w: number; h: number };
    region: Region;
    params: LocationParams;
    rng: Rng;
    river: TerrainPath | null;
    inCoast: (x: number, y: number) => boolean;
}

const STEP = 10;

const MAX_ROADS = 1800;

function walk(ctx: RoadContext, from: Pt, angle: number, len: number, bend: number, stop?: (x: number, y: number) => boolean): Pt[] {
    const { size, rng } = ctx;

    const noise = smoothNoise(rng);

    const off = rng() * 40;

    const pts: Pt[] = [[from[0], from[1]]];

    let [x, y] = from;

    for (let s = 0; s < len; s += STEP) {
        const heading = angle + bend * (noise(s / 140 + off) - 0.5) * 2;

        x += Math.cos(heading) * STEP;
        y += Math.sin(heading) * STEP;

        if (x < 3 || y < 3 || x > size.w - 3 || y > size.h - 3 || ctx.inCoast(x, y) || stop?.(x, y)) break;

        pts.push([x, y]);
    }

    return pts;
}

function through(ctx: RoadContext, c: Pt, angle: number, half: number, bend: number): Pt[] {
    const back = walk(ctx, c, angle + Math.PI, half, bend).reverse();

    const fwd = walk(ctx, c, angle, half, bend);

    return [...back, ...fwd.slice(1)];
}

const road = (pts: Pt[], w: number): TerrainPath => ({ kind: 'road', pts, w });

export function mainRoads(ctx: RoadContext): TerrainPath[] {
    const { region, params, rng, river } = ctx;

    const w = params.roadWidth;

    const c: Pt = [region.cx, region.cy];

    const n = params.mainRoads;

    const out: TerrainPath[] = [];

    const radialLen = (a: number) => ellipseRadius(region, a) * 1.3;

    if (params.plan === 'radial') {
        const base = rng() * Math.PI * 2;

        for (let i = 0; i < n; i++) {
            const a = base + (i / n) * Math.PI * 2 + rrange(rng, -0.25, 0.25);

            out.push(road(walk(ctx, c, a, radialLen(a), 0.35), w));
        }
    } else if (params.plan === 'grid') {
        const nh = Math.max(1, Math.ceil(n / 2));

        const nv = Math.max(0, n - nh);

        for (let k = 0; k < nh; k++) {
            const y = region.cy + ((k + 0.5) / nh - 0.5) * 2 * region.ry * 0.75;

            out.push(road(through(ctx, [region.cx, y], 0, region.rx * 1.25, 0.12), w));
        }

        for (let k = 0; k < nv; k++) {
            const x = region.cx + ((k + 0.5) / nv - 0.5) * 2 * region.rx * 0.75;

            out.push(road(through(ctx, [x, region.cy], Math.PI / 2, region.ry * 1.25, 0.12), w));
        }
    } else {
        const a0 = rng() * Math.PI;

        for (let i = 0; i < Math.min(2, n); i++) {
            const a = a0 + i * (Math.PI / 2 + rrange(rng, -0.4, 0.4));

            out.push(road(through(ctx, c, a, radialLen(a), 0.25), w));
        }

        for (let i = 2; i < n; i++) {
            const a = rng() * Math.PI * 2;

            out.push(road(walk(ctx, c, a, radialLen(a), 0.3), w));
        }

        if (params.plan === 'river' && river) {
            const off = river.w / 2 + w / 2 + 12;

            const pts: Pt[] = [];

            for (let i = 1; i < river.pts.length - 1; i++) {
                const [x0, y0] = river.pts[i - 1];

                const [x1, y1] = river.pts[i + 1];

                const l = Math.hypot(x1 - x0, y1 - y0) || 1;

                const p: Pt = [river.pts[i][0] - ((y1 - y0) / l) * off, river.pts[i][1] + ((x1 - x0) / l) * off];

                if (inEllipse(region, p[0], p[1], 1.25) && !ctx.inCoast(p[0], p[1])) pts.push(p);
            }

            if (pts.length > 2) out.push(road(pts, w));
        }
    }

    return out.filter((r) => r.pts.length >= 2);
}

export function secondaryRoads(ctx: RoadContext, main: TerrainPath[]): TerrainPath[] {
    const { region, params, rng, river } = ctx;

    const out: TerrainPath[] = [];

    const spacing = 110 - 55 * params.density;

    const wet = (x: number, y: number) => !!river && distToPolyline(river.pts, x, y) < river.w / 2 + 6;

    const inRegion = (x: number, y: number) => inEllipse(region, x, y, 1.02);

    const branch = (parent: TerrainPath, minLen: number, maxLen: number, w: number, gap: number, tertiary: boolean) => {
        let acc = rng() * gap;

        for (let i = 1; i < parent.pts.length && out.length < MAX_ROADS; i++) {
            const [ax, ay] = parent.pts[i - 1];

            const [bx, by] = parent.pts[i];

            acc += Math.hypot(bx - ax, by - ay);

            if (acc < gap) continue;

            acc = 0;

            if (!inRegion(bx, by)) continue;

            const ang = Math.atan2(by - ay, bx - ax);

            const sides = params.density > 0.6 || tertiary ? [1, -1] : [rng() < 0.5 ? 1 : -1];

            for (const sd of sides) {
                const a = ang + sd * (Math.PI / 2) + rrange(rng, -0.12, 0.12);

                const pts = walk(ctx, [bx, by], a, rrange(rng, minLen, maxLen), 0.12, (x, y) => !inRegion(x, y) || wet(x, y));

                if (pts.length >= 3) out.push(road(pts, w));
            }
        }
    };

    for (const m of main) branch(m, 70, 200, Math.max(4, params.roadWidth * 0.6), spacing, false);

    if (params.density > 0.7) {
        for (const s of [...out]) branch(s, 40, 100, Math.max(3, params.roadWidth * 0.4), spacing * 0.8, true);
    }

    return out;
}
