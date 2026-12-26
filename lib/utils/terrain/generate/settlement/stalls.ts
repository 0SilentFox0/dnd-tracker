import { bbox, centroid, insetConvex, pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { hashSeed, mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Settlement, SStall } from '@/types/maps/terrain';

const COLS = ['#b8473a', '#3b6c8c', '#c79a2f', '#5a8a45', '#8a4b86'];

export function marketStalls(M: Settlement): SStall[] {
    const p = M.plazas[0];

    if (!p) return [];

    const rnd = mulberry32(hashSeed(`s${M.seedKey}`));

    const cen = centroid(p);

    const hall = M.houses.find((h) => h.id === M.hallId) ?? null;

    const ea = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);

    const max = M.kind === 'city' || M.kind === 'capital' ? 16 : 10;

    const stalls: SStall[] = [];

    let nextId = M.nextId;

    for (let t = 0; t < 400 && stalls.length < max; t++) {
        const [x0, y0, x1, y1] = bbox(p);

        const x = x0 + rnd() * (x1 - x0);

        const y = y0 + rnd() * (y1 - y0);

        const ip = insetConvex(p, 7);

        if (!ip || !pip(ip, x, y)) continue;

        if (Math.hypot(x - cen[0], y - cen[1]) < (hall ? hall.w / 2 + 8 : 20)) continue;

        if (hall && pip(rectCorners(hall, 8), x, y)) continue;

        if (stalls.some((s) => Math.hypot(s.x - x, s.y - y) < 19)) continue;

        stalls.push({ id: nextId++, x, y, w: 14, h: 9, a: ea + rnd() * 0.12, col: COLS[Math.floor(rnd() * COLS.length)] });
    }

    return stalls;
}
