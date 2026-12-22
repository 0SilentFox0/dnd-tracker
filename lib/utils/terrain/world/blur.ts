import {
    LAND_BLUR_MIN_SIGMA,
    PROTO_MASK_EDGE,
    type WorldChannel,
    worldSlot,
} from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export function readChannel(set: MaskSet, c: WorldChannel): Float32Array {
    const { mask, channel } = worldSlot(c);

    const src = set.data[mask];

    const out = new Float32Array(set.w * set.h);

    if (!src) {
        return out;
    }

    for (let i = 0; i < out.length; i++) {
        out[i] = src[i * 4 + channel] / 255;
    }

    return out;
}

function boxSizes(sigma: number): number[] {
    const wIdeal = Math.sqrt((12 * sigma * sigma) / 3 + 1);

    let wl = Math.floor(wIdeal);

    if (wl % 2 === 0) {
        wl--;
    }

    wl = Math.max(1, wl);

    const wu = wl + 2;

    const m = Math.round((12 * sigma * sigma - 3 * wl * wl - 12 * wl - 9) / (-4 * wl - 4));

    return [0, 1, 2].map((i) => (i < m ? wl : wu));
}

// Running-sum box blur along one axis with clamp-to-edge.
function boxPass(
    src: Float32Array,
    dst: Float32Array,
    len: number,
    lines: number,
    stride: number,
    lineStride: number,
    radius: number,
) {
    const inv = 1 / (2 * radius + 1);

    for (let l = 0; l < lines; l++) {
        const base = l * lineStride;

        const first = src[base];

        const last = src[base + (len - 1) * stride];

        let acc = first * radius;

        for (let k = 0; k < radius; k++) {
            acc += src[base + Math.min(k, len - 1) * stride];
        }

        for (let i = 0; i < len; i++) {
            const add = i + radius;

            acc += add >= len ? last : src[base + add * stride];
            dst[base + i * stride] = acc * inv;

            const sub = i - radius;

            acc -= sub < 0 ? first : src[base + sub * stride];
        }
    }
}

export function gaussBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
    if (!(sigma > 0) || w < 1 || h < 1) {
        return new Float32Array(src);
    }

    const a: Float32Array = new Float32Array(src);

    const b: Float32Array = new Float32Array(src.length);

    for (const size of boxSizes(sigma)) {
        const r = (size - 1) >> 1;

        if (r < 1) {
            continue;
        }

        boxPass(a, b, w, h, 1, w, r);
        boxPass(b, a, h, w, w, 1, r);
    }

    return a;
}

export const maskSigma = (protoSigma: number, set: { w: number; h: number }) =>
    (protoSigma * Math.max(set.w, set.h)) / PROTO_MASK_EDGE;

/** Land sigma at a world scale: divided by sqrt(scale) so the coast keeps its detail, floored at LAND_BLUR_MIN_SIGMA mask px. */
export const landSigma = (protoSigma: number, set: { w: number; h: number }, worldScale = 1) =>
    Math.max(LAND_BLUR_MIN_SIGMA, maskSigma(protoSigma, set) / Math.sqrt(worldScale));

const MAX_TAPS_RADIUS = 25;

export function blurPlan(sigmaMaskPx: number): {
    down: 1 | 2 | 4 | 8;
    sigma: number;
    radius: number;
} {
    const downs = [1, 2, 4, 8] as const;

    const down =
        downs.find((d) => Math.ceil((3 * sigmaMaskPx) / d) <= MAX_TAPS_RADIUS) ?? 8;

    const sigma = sigmaMaskPx / down;

    return { down, sigma, radius: Math.ceil(3 * sigma) };
}

interface Fingerprint {
    a: number;
    b: number;
    nonzero: number;
}

function fingerprint(set: MaskSet, c: WorldChannel): Fingerprint {
    const { mask, channel } = worldSlot(c);

    const src = set.data[mask];

    let a = 0x811c9dc5;

    let b = 0;

    let nonzero = 0;

    if (src) {
        for (let i = channel, n = 0; i < src.length; i += 4, n++) {
            const v = src[i];

            if (v === 0) continue;

            nonzero++;
            a = Math.imul(a ^ v ^ (n << 8), 0x01000193);
            b = (b + v * ((n & 0xffff) + 1)) | 0;
        }
    }

    return { a, b, nonzero };
}

const MEMO_BYTES = 64 * 1024 * 1024;

let memoBytes = 0;

/** Blurred channels keyed by content (oldest evicted past a byte budget), so a scatter after an edit only re-blurs the channels that changed. */
const sharedBlurs = new Map<string, { fp: Fingerprint; value: Float32Array }>();

/** Blurs a mask channel once per (channel, sigma); unchanged channels are reused across scatters and empty ones cost no blur. */
export function createBlurMemo(set: MaskSet): (c: WorldChannel, sigma: number) => Float32Array {
    const cache = new Map<string, Float32Array>();

    return (c, sigma) => {
        const key = `${c}:${sigma}`;

        let f = cache.get(key);

        if (f) return f;

        const fp = fingerprint(set, c);

        const shared = `${key}:${set.w}x${set.h}`;

        const hit = sharedBlurs.get(shared);

        if (hit && hit.fp.a === fp.a && hit.fp.b === fp.b && hit.fp.nonzero === fp.nonzero) {
            f = hit.value;
        } else {
            f = fp.nonzero === 0 ? new Float32Array(set.w * set.h) : gaussBlur(readChannel(set, c), set.w, set.h, sigma);

            const old = sharedBlurs.get(shared);

            if (old) memoBytes -= old.value.byteLength;

            sharedBlurs.delete(shared);
            sharedBlurs.set(shared, { fp, value: f });
            memoBytes += f.byteLength;

            for (const [k, v] of sharedBlurs) {
                if (memoBytes <= MEMO_BYTES || k === shared) break;

                sharedBlurs.delete(k);
                memoBytes -= v.value.byteLength;
            }
        }

        cache.set(key, f);

        return f;
    };
}
