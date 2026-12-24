import { inArea } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { hatchPoly, type PaintCtx, polyPath } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox, offsetLine } from '@/lib/utils/terrain/settlement/geometry';
import { hashSeed, mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Settlement, SField } from '@/types/terrain';

export const PAINTED_GROUND: Record<'c', { grass: string; grassTex: number; rut: number; field: number }> = {
    c: { grass: '#4f9a2a', grassTex: 0.34, rut: 0.3, field: 0.4 },
};

const FIELD_INK: Record<SField['kind'], string> = {
    plough: '#3b2616',
    wheat: '#f2d266',
    green: '#2c6a1c',
    flax: '#9ab7d8',
    orchard: '#2f6a22',
};

const on = (p: PaintCtx) => p.st === 'c';

/** Saturated grass with hand-drawn tufts; runs right after the base ground, so water is still cut out afterwards. */
export function paintedGround(p: PaintCtx, s: Settlement): void {
    if (!on(p)) return;

    const { c } = p;

    const G = PAINTED_GROUND.c;

    c.save();
    c.globalCompositeOperation = 'overlay';
    c.globalAlpha = G.grassTex;
    c.fillStyle = G.grass;
    c.fillRect(0, 0, s.w, s.h);
    c.restore();

    const rnd = mulberry32(hashSeed(`pg${s.seedKey}`));

    const n = Math.round((s.w * s.h) / 240);

    c.save();
    c.lineCap = 'round';
    c.lineWidth = 0.8;

    for (const [col, alpha] of [['#2d6a1d', 0.5], ['#93d058', 0.5]] as const) {
        c.strokeStyle = col;
        c.globalAlpha = alpha;
        c.beginPath();

        for (let i = 0; i < n / 2; i++) {
            const x = rnd() * s.w;

            const y = rnd() * s.h;

            const l = 2.2 + rnd() * 2.4;

            if (!inArea(p.area, x, y, 6)) continue;

            for (const d of [-0.5, 0, 0.5]) {
                c.moveTo(x, y);
                c.lineTo(x + d * l, y - l * (d === 0 ? 1 : 0.8));
            }
        }

        c.stroke();
    }

    c.restore();
}

export function paintedFields(p: PaintCtx, s: Settlement): void {
    if (!on(p)) return;

    const { c } = p;

    for (const f of s.fields) {
        if (f.kind === 'orchard') continue;

        hatchPoly(c, f.poly, f.a, 3.4, FIELD_INK[f.kind], 1.1, PAINTED_GROUND.c.field);
        c.save();
        polyPath(c, f.poly);
        c.strokeStyle = 'rgba(40,28,10,.4)';
        c.lineWidth = 1;
        c.stroke();
        c.restore();
    }
}

/** Wheel ruts along dirt roads. */
export function paintedRuts(p: PaintCtx, s: Settlement): void {
    if (!on(p)) return;

    const { c } = p;

    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = `rgba(60,40,20,${PAINTED_GROUND.c.rut})`;
    c.lineWidth = 0.9;
    c.setLineDash([7, 3]);

    for (const r of s.roads) {
        if (r.kind !== 'dirt' || r.pts.length < 2) continue;

        for (const off of [-r.w * 0.18, r.w * 0.18]) {
            const line = offsetLine(r.pts, off);

            c.beginPath();
            line.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
            c.stroke();
        }
    }

    c.restore();
}

/** Paving stones scattered over the city floor; call with the city polygon already clipped. */
export function paintedCobble(p: PaintCtx, s: Settlement): void {
    if (!on(p) || !s.cityPoly) return;

    const { c } = p;

    const rnd = mulberry32(hashSeed(`pc${s.seedKey}`));

    const [x0, y0, x1, y1] = bbox(s.cityPoly);

    const n = Math.round(((x1 - x0) * (y1 - y0)) / 26);

    for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0);

        const y = y0 + rnd() * (y1 - y0);

        const dark = rnd() < 0.5;

        const w = 2.4 + rnd() * 1.2;

        const h = 1.6 + rnd() * 0.8;

        if (!inArea(p.area, x, y, 5)) continue;

        c.fillStyle = dark ? 'rgba(52,44,30,.2)' : 'rgba(250,240,210,.26)';
        c.fillRect(x, y, w, h);
    }
}
