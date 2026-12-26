import { RELIEF } from '@/lib/constants/terrain/atlas';
import { clamp } from '@/lib/utils/common/clamp';
import { bilerp } from '@/lib/utils/common/geometry/bilerp';
import { smoothstep } from '@/lib/utils/common/geometry/easing';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { type BlurredChannel, createBlurMemo, gaussBlur, landSigma, maskSigma, readChannel } from '@/lib/utils/terrain/world/blur';

export interface ReliefField {
    w: number;
    h: number;
    data: Float32Array;
    max: number;
}

// Wide blur centres a ridge on its stroke axis so peaks do not tie across a flat plateau.
const SPINE_SHARE = 0.25;

export function reliefLow(set: MaskSet, worldScale = 1, blurred: BlurredChannel = createBlurMemo(set, null)): ReliefField {
    const { w, h } = set;

    const land = readChannel(set, 'land');

    const baseBlur = gaussBlur(land, w, h, landSigma(RELIEF.baseSigma, set, worldScale));

    const coast = gaussBlur(land, w, h, landSigma(1, set, worldScale));

    const hills = blurred('hills', maskSigma(6, set));

    const mount = blurred('mount', maskSigma(3, set));

    const spine = gaussBlur(readChannel(set, 'mount'), w, h, maskSigma(12, set));

    const data = new Float32Array(w * h);

    let max = 0;

    for (let i = 0; i < data.length; i++) {
        if (coast[i] < 0.5) continue;

        const low = RELIEF.base * smoothstep(0.5, 1, baseBlur[i]) + RELIEF.hills * hills[i];

        const v = mount[i] > 0 ? low + RELIEF.mount * Math.pow(mount[i], RELIEF.spinePow) * (1 - SPINE_SHARE + SPINE_SHARE * spine[i]) : low;

        data[i] = v;

        if (v > max) max = v;
    }

    return { w, h, data, max };
}

export function reliefAt(f: ReliefField, u: number, v: number): number {
    const x = clamp(u * f.w - 0.5, 0, f.w - 1);

    const y = clamp(v * f.h - 0.5, 0, f.h - 1);

    const x0 = Math.floor(x);

    const y0 = Math.floor(y);

    const x1 = Math.min(f.w - 1, x0 + 1);

    const y1 = Math.min(f.h - 1, y0 + 1);

    const d = f.data;

    return bilerp(d[y0 * f.w + x0], d[y0 * f.w + x1], d[y1 * f.w + x0], d[y1 * f.w + x1], x - x0, y - y0);
}

export function ridgePeaks(f: ReliefField, minH: number, cell: number): { u: number; v: number; h: number }[] {
    const out: { u: number; v: number; h: number }[] = [];

    for (let cy = 0; cy < f.h; cy += cell) {
        for (let cx = 0; cx < f.w; cx += cell) {
            let best = -1;

            let bx = 0;

            let by = 0;

            for (let y = cy; y < Math.min(f.h, cy + cell); y++) {
                for (let x = cx; x < Math.min(f.w, cx + cell); x++) {
                    const hv = f.data[y * f.w + x];

                    if (hv > best) {
                        best = hv;
                        bx = x;
                        by = y;
                    }
                }
            }

            if (best >= minH) out.push({ u: (bx + 0.5) / f.w, v: (by + 0.5) / f.h, h: best });
        }
    }

    return out;
}

/** Upward screen shift of a point of height `h`, in scene units. */
export const liftScene = (h: number, size: { w: number; h: number }): number => h * RELIEF.liftK * size.h;

/** Front-most ground point g under screen point p: g.x = p.x and g.y - lift(H(g)) = p.y. */
export function groundFromScreen(
    f: ReliefField,
    size: { w: number; h: number },
    p: { x: number; y: number }
): { x: number; y: number } {
    const maxLift = liftScene(f.max, size);

    if (!(maxLift > 0)) return p;

    const step = (0.5 * size.w) / f.w;

    for (let i = Math.ceil(maxLift / step); i > 0; i--) {
        const y = p.y + i * step;

        if (y - liftScene(reliefAt(f, p.x / size.w, y / size.h), size) <= p.y) return { x: p.x, y };
    }

    return p;
}
