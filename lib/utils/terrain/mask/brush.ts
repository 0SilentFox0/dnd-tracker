import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export interface Dab {
    x: number;
    y: number;
    radius: number;
    softness: number;
    strength: number;
}

export interface DirtyRect {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

export const unionRects = (a: DirtyRect | null, b: DirtyRect | null): DirtyRect | null =>
    !a
        ? b
        : !b
          ? a
          : {
                x0: Math.min(a.x0, b.x0),
                y0: Math.min(a.y0, b.y0),
                x1: Math.max(a.x1, b.x1),
                y1: Math.max(a.y1, b.y1),
            };

export function paintDab(
    set: MaskSet,
    materialIndex: number,
    dab: Dab,
    mode: 'paint' | 'erase',
): DirtyRect | null {
    const mask = set.data[materialIndex >> 2];

    const { radius } = dab;

    if (!mask || !(radius > 0)) {
        return null;
    }

    const ch = materialIndex & 3;

    const channels = set.data.length * 4;

    const x0 = Math.max(0, Math.floor(dab.x - radius));

    const y0 = Math.max(0, Math.floor(dab.y - radius));

    const x1 = Math.min(set.w, Math.ceil(dab.x + radius) + 1);

    const y1 = Math.min(set.h, Math.ceil(dab.y + radius) + 1);

    if (x0 >= x1 || y0 >= y1) {
        return null;
    }

    const soft = clamp(dab.softness, 0, 1);

    const inner = radius * (1 - soft);

    const span = radius - inner;

    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const d = Math.hypot(x - dab.x, y - dab.y);

            if (d > radius) {
                continue;
            }

            const falloff = d <= inner || span <= 0 ? 1 : 1 - (d - inner) / span;

            const amount = Math.round(dab.strength * falloff * 255);

            if (amount <= 0) {
                continue;
            }

            const px = (y * set.w + x) * 4;

            const i = px + ch;

            if (mode === 'paint') {
                mask[i] = Math.max(mask[i], amount);

                // painting makes this material visible: lower the layers drawn above it
                for (let j = materialIndex + 1; j < channels; j++) {
                    const above = set.data[j >> 2];

                    const k = px + (j & 3);

                    above[k] = Math.max(0, above[k] - amount);
                }
            } else {
                mask[i] = Math.max(0, mask[i] - amount);
            }
        }
    }

    return { x0, y0, x1, y1 };
}

export function strokeDabs(
    from: { x: number; y: number },
    to: { x: number; y: number },
    dab: Dab,
    spacing = 0.25,
): Dab[] {
    const step = Math.max(dab.radius * spacing, 0.5);

    const dist = Math.hypot(to.x - from.x, to.y - from.y);

    const n = Math.max(1, Math.round(dist / step));

    const out: Dab[] = [];

    for (let i = 1; i <= n; i++) {
        const t = i / n;

        out.push({
            ...dab,
            x: from.x + (to.x - from.x) * t,
            y: from.y + (to.y - from.y) * t,
        });
    }

    return out;
}
