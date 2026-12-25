import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export interface WorldDab {
    x: number;
    y: number;
    r: number;
}

export interface WorldPaintTarget {
    channel: WorldChannel;
    white: boolean;
    alpha: number;
    /** White strokes stop at this coverage (0..1, default 1) however often they overlap. */
    level?: number;
    /** Scales alpha by this channel's raw coverage (or its complement). */
    clip?: { channel: WorldChannel; invert?: boolean };
}

// Piecewise linear radial profile of the prototype gradient: 0 -> 1, 0.6 -> 0.8, 1 -> 0.
const falloff = (t: number) => (t < 0.6 ? 1 - t / 3 : (1 - t) * 2);

export function worldDab(
    set: MaskSet,
    slot: { mask: number; channel: number },
    dab: WorldDab,
    paint: { white: boolean; alpha: number; level?: number; clip?: { slot: { mask: number; channel: number }; invert?: boolean } },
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

    const target = paint.white ? 255 * (paint.level ?? 1) : 0;

    const { clip } = paint;

    const clipMask = clip ? set.data[clip.slot.mask] : null;

    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const d = Math.hypot(x - dab.x, y - dab.y);

            if (d >= dab.r) {
                continue;
            }

            const base = (y * set.w + x) * 4;

            let cover = 1;

            if (clip) {
                const raw = clipMask ? clipMask[base + clip.slot.channel] / 255 : 0;

                cover = clip.invert ? 1 - raw : raw;
            }

            const a = paint.alpha * falloff(d / dab.r) * cover;

            const i = base + slot.channel;

            if (paint.white && mask[i] >= target) continue;

            mask[i] = mask[i] + (target - mask[i]) * a;
        }
    }

    return { x0, y0, x1, y1 };
}

export function paintWorldTargets(set: MaskSet, targets: readonly WorldPaintTarget[], dabs: readonly WorldDab[]): void {
    for (const t of targets) {
        const paint = {
            white: t.white,
            alpha: t.alpha,
            level: t.level,
            clip: t.clip && { slot: worldSlot(t.clip.channel), invert: t.clip.invert },
        };

        const slot = worldSlot(t.channel);

        for (const dab of dabs) worldDab(set, slot, dab, paint);
    }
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
