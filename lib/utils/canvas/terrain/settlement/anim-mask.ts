import { SETTLEMENT_ANIM_FORMAT, settlementLongCode } from '@/lib/constants/terrain/settlement';
import { ANIM_MASK_MAX_PX } from '@/lib/constants/terrain/world-channels';
import { hasWater, waterField } from '@/lib/utils/canvas/terrain/settlement/water-tex';
import { clamp } from '@/lib/utils/common/clamp';
import { pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, Settlement, TerrainStyle } from '@/types/terrain';

function footprints(s: Settlement): Pt[][] {
    const out: Pt[][] = [];

    for (const b of s.bridges) out.push(rectCorners({ x: b.x, y: b.y, w: b.l, h: b.w + 6, a: b.a }, 1));

    for (const d of s.docks) {
        const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);

        out.push(rectCorners({ x: (d.a[0] + d.b[0]) / 2, y: (d.a[1] + d.b[1]) / 2, w: L, h: d.w, a: Math.atan2(d.b[1] - d.a[1], d.b[0] - d.a[0]) }, 2));
    }

    for (const b of s.boats) out.push(rectCorners({ x: b.x, y: b.y, w: b.len + 4, h: b.len * (b.ship ? 0.3 : 0.34) + 3, a: b.a }));

    return out;
}

/** R = water (calm-water mask) minus bridge, dock, boat footprints and anything the top layer paints over it (`top` alpha); G/B = river flow; A = format. Null without water. */
export function settlementAnimMaskPixels(s: Settlement, style: TerrainStyle, extra?: { mask: Uint8Array; w: number; h: number } | null, top?: { w: number; h: number; data: Uint8Array } | null): { w: number; h: number; rgba: Uint8ClampedArray } | null {
    if (!hasWater(s) && !extra) return null;

    const field = waterField(s, extra ?? undefined);

    if (!field) return null;

    const k = Math.min(1, ANIM_MASK_MAX_PX / Math.max(field.w, field.h));

    const w = Math.max(1, Math.round(field.w * k));

    const h = Math.max(1, Math.round(field.h * k));

    const alpha = SETTLEMENT_ANIM_FORMAT[style === 'ink' ? 'ink' : 'color'] + settlementLongCode(Math.max(s.w, s.h));

    const rgba = new Uint8ClampedArray(w * h * 4);

    const at = (u: number, v: number) => clamp(Math.floor(v), 0, field.h - 1) * field.w + clamp(Math.floor(u), 0, field.w - 1);

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const u = (x + 0.5) / k;

            const v = (y + 0.5) / k;

            const o = (y * w + x) * 4;

            const hard =
                (field.m[at(u - 0.25 / k, v - 0.25 / k) * 4] + field.m[at(u + 0.25 / k, v - 0.25 / k) * 4] + field.m[at(u - 0.25 / k, v + 0.25 / k) * 4] + field.m[at(u + 0.25 / k, v + 0.25 / k) * 4]) / 4;

            const i = at(u, v) * 4;

            let occ = 0;

            if (top) occ = top.data[Math.min(top.h - 1, Math.floor(((y + 0.5) / h) * top.h)) * top.w + Math.min(top.w - 1, Math.floor(((x + 0.5) / w) * top.w))] / 255;

            rgba[o] = Math.round(hard * (1 - occ));
            rgba[o + 1] = field.flow[i];
            rgba[o + 2] = field.flow[i + 1];
            rgba[o + 3] = alpha;
        }
    }

    for (const poly of footprints(s)) {
        const xs = poly.map((p) => p[0] * k);

        const ys = poly.map((p) => p[1] * k);

        const x0 = Math.max(0, Math.floor(Math.min(...xs)));

        const x1 = Math.min(w - 1, Math.ceil(Math.max(...xs)));

        const y0 = Math.max(0, Math.floor(Math.min(...ys)));

        const y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)));

        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                if (pip(poly, (x + 0.5) / k, (y + 0.5) / k)) rgba[(y * w + x) * 4] = 0;
            }
        }
    }

    return { w, h, rgba };
}
