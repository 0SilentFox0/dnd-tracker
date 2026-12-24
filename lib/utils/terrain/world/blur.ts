import {
    LAND_BLUR_MIN_SIGMA,
    PROTO_MASK_EDGE,
    type WorldChannel,
    worldSlot,
} from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { boxColumns, boxRows, extentOf } from '@/lib/utils/terrain/world/box-blur';

const UNIT = Float32Array.from({ length: 256 }, (_, v) => v / 255);

export function readChannel(set: MaskSet, c: WorldChannel): Float32Array {
    const { mask, channel } = worldSlot(c);

    const src = set.data[mask];

    const out = new Float32Array(set.w * set.h);

    if (!src) {
        return out;
    }

    for (let i = 0, at = channel; i < out.length; i++, at += 4) {
        out[i] = UNIT[src[at]];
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

export function gaussBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
    const a: Float32Array = new Float32Array(src);

    let area = sigma > 0 ? extentOf(a, w, h) : null;

    if (!area) return a;

    const b: Float32Array = new Float32Array(src.length);

    for (const size of boxSizes(sigma)) {
        const r = (size - 1) >> 1;

        if (r < 1) {
            continue;
        }

        area = boxRows(a, b, { w, h, r }, area);
        area = boxColumns(b, a, { w, h, r }, area);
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

/** Every blurred channel of the largest mask at once: with less room each scatter of such a map drops what the next one needs. */
const MEMO_BYTES = 72 * 1024 * 1024;

let memoBytes = 0;

/** Blurred channels keyed by content (oldest evicted past a byte budget), so a scatter after an edit only re-blurs the channels that changed. */
const sharedBlurs = new Map<string, { fp: Fingerprint; value: Float32Array }>();

/** All unpainted channels are this one field; nobody writes to a blurred channel. */
let blank = new Float32Array(0);

export const isBlank = (field: Float32Array): boolean => field === blank;

function blankOf(length: number): Float32Array {
    if (blank.length !== length) blank = new Float32Array(length);

    return blank;
}

function share(key: string, fp: Fingerprint, value: Float32Array): void {
    memoBytes += value.byteLength - (sharedBlurs.get(key)?.value.byteLength ?? 0);
    sharedBlurs.delete(key);
    sharedBlurs.set(key, { fp, value });

    for (const [k, v] of sharedBlurs) {
        if (memoBytes <= MEMO_BYTES || k === key) break;

        sharedBlurs.delete(k);
        memoBytes -= v.value.byteLength;
    }
}

export type BlurredChannel = (c: WorldChannel, sigma: number) => Float32Array;

/** Blurs a mask channel once per (channel, sigma); unchanged channels are reused across scatters and empty ones cost no blur. */
export function createBlurMemo(set: MaskSet): BlurredChannel {
    const cache = new Map<string, Float32Array>();

    const blurred = (c: WorldChannel, sigma: number, key: string): Float32Array => {
        const fp = fingerprint(set, c);

        if (fp.nonzero === 0) return blankOf(set.w * set.h);

        const shared = `${key}:${set.w}x${set.h}`;

        const hit = sharedBlurs.get(shared);

        if (hit && hit.fp.a === fp.a && hit.fp.b === fp.b && hit.fp.nonzero === fp.nonzero) return hit.value;

        const value = gaussBlur(readChannel(set, c), set.w, set.h, sigma);

        share(shared, fp, value);

        return value;
    };

    return (c, sigma) => {
        const key = `${c}:${sigma}`;

        let field = cache.get(key);

        if (!field) {
            field = blurred(c, sigma, key);
            cache.set(key, field);
        }

        return field;
    };
}
