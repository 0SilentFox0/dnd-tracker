import type { WorldBrushId, WorldChannel } from '@/lib/constants/terrain/world-channels';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export interface WorldDab {
    x: number;
    y: number;
    r: number;
}

export function worldBrushTarget(
    brush: WorldBrushId,
    erase: boolean,
): { channel: WorldChannel; white: boolean; alpha: (density: number) => number } {
    if (brush === 'sea') {
        return { channel: 'land', white: erase, alpha: () => 0.9 };
    }

    if (brush === 'land') {
        return { channel: 'land', white: !erase, alpha: () => 0.9 };
    }

    return { channel: brush, white: !erase, alpha: (density) => density * 0.6 };
}

// Piecewise linear radial profile of the prototype gradient: 0 -> 1, 0.6 -> 0.8, 1 -> 0.
const falloff = (t: number) => (t < 0.6 ? 1 - t / 3 : (1 - t) * 2);

export function worldDab(
    set: MaskSet,
    slot: { mask: number; channel: number },
    dab: WorldDab,
    paint: { white: boolean; alpha: number },
): DirtyRect | null {
    const mask = set.data[slot.mask];

    if (!mask || !(dab.r > 0)) {
        return null;
    }

    const x0 = Math.max(0, Math.floor(dab.x - dab.r));

    const y0 = Math.max(0, Math.floor(dab.y - dab.r));

    const x1 = Math.min(set.w, Math.ceil(dab.x + dab.r) + 1);

    const y1 = Math.min(set.h, Math.ceil(dab.y + dab.r) + 1);

    if (x0 >= x1 || y0 >= y1) {
        return null;
    }

    const target = paint.white ? 255 : 0;

    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const d = Math.hypot(x - dab.x, y - dab.y);

            if (d >= dab.r) {
                continue;
            }

            const a = paint.alpha * falloff(d / dab.r);

            const i = (y * set.w + x) * 4 + slot.channel;

            mask[i] = mask[i] + (target - mask[i]) * a;
        }
    }

    return { x0, y0, x1, y1 };
}

export function worldStrokeDabs(
    from: { x: number; y: number },
    to: { x: number; y: number },
    r: number,
): WorldDab[] {
    const step = Math.max(1, r / 4);

    const dist = Math.hypot(to.x - from.x, to.y - from.y);

    const out: WorldDab[] = [];

    for (let d = step; d <= dist + 1e-9; d += step) {
        const t = d / dist;

        out.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, r });
    }

    return out;
}
