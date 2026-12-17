import { type LocationKind, pick,type Rng, rrange } from '@/lib/utils/terrain/generate/location/params';
import type { Plot } from '@/lib/utils/terrain/generate/location/plots';
import type { Building } from '@/types/terrain';

const ROOFSETS: Record<LocationKind, readonly string[]> = {
    hamlet: ['roof-thatch', 'roof-thatch', 'roof-thatch', 'roof-shingle', 'roof-moss'],
    village: ['roof-thatch', 'roof-thatch', 'roof-shingle', 'roof-shingle', 'roof-terracotta', 'roof-moss'],
    town: ['roof-terracotta', 'roof-terracotta', 'roof-slate', 'roof-shingle', 'roof-moss', 'roof-thatch'],
    city: ['roof-terracotta', 'roof-terracotta', 'roof-slate', 'roof-slate', 'roof-shingle', 'roof-lead'],
    capital: ['roof-terracotta', 'roof-slate', 'roof-slate', 'roof-lead', 'roof-shingle', 'roof-stone'],
};

export function buildingForPlot(plot: Plot, kind: LocationKind, rng: Rng, id: string): Building {
    const inner = plot.d < 0.3;

    const w = plot.w * rrange(rng, 0.72, 0.94);

    const h = plot.h * rrange(rng, 0.7, 0.94);

    const hall = inner && kind !== 'hamlet' && rng() < 0.1;

    const shape = !hall && w > 20 && h > 15 && rng() < 0.18 ? 'L' : 'rect';

    const floors = (plot.d < 0.3 && kind !== 'hamlet' ? pick(rng, [2, 3]) : plot.d < 0.6 && kind !== 'hamlet' ? pick(rng, [1, 2]) : 1) as 1 | 2 | 3;

    return {
        id,
        x: plot.x,
        y: plot.y,
        w: hall ? w * 1.25 : w,
        h: hall ? h * 1.2 : h,
        r: plot.r + rrange(rng, -0.06, 0.06),
        shape,
        roof: plot.d < 0.25 && rng() < 0.5 ? 'roof-slate' : pick(rng, ROOFSETS[kind]),
        floors,
        kind: hall ? 'hall' : 'house',
    };
}

export function centerBuilding(kind: LocationKind, cx: number, cy: number, rng: Rng, id: string): Building {
    const temple = kind === 'city' || kind === 'capital';

    return {
        id,
        x: cx,
        y: cy,
        w: temple ? 46 : 34,
        h: temple ? 32 : 24,
        r: rrange(rng, -0.1, 0.1),
        shape: temple ? 'L' : 'rect',
        roof: temple ? 'roof-slate' : 'roof-shingle',
        floors: temple ? 3 : 2,
        kind: temple ? 'temple' : 'hall',
    };
}
