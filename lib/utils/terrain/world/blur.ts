import {
    LAND_BLUR_MIN_SIGMA,
    PROTO_MASK_EDGE,
    type WorldChannel,
    worldSlot,
} from '@/lib/constants/terrain/world-channels';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { boxColumns, boxRows, emptySpans, type Spans, spansOf } from '@/lib/utils/terrain/world/box-blur';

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

/** The other side of a blur; every blur leaves it for the next. */
let scratch = new Float32Array(0);

function scratchOf(length: number): Float32Array {
    if (scratch.length === length) scratch.fill(0);
    else scratch = new Float32Array(length);

    return scratch;
}

/** Blurs `a` itself, which is 0 outside of `spans`. */
function blurInPlace(a: Float32Array, { w, h, sigma }: { w: number; h: number; sigma: number }, spans: Spans): void {
    const b = scratchOf(a.length);

    for (const size of boxSizes(sigma)) {
        const r = (size - 1) >> 1;

        if (r < 1) {
            continue;
        }

        spans = boxRows(a, b, { w, h, r }, spans);
        spans = boxColumns(b, a, { w, h, r }, spans);
    }
}

export function gaussBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
    const out: Float32Array = new Float32Array(src);

    const spans = sigma > 0 ? spansOf(out, w, h) : null;

    if (spans) blurInPlace(out, { w, h, sigma }, spans);

    return out;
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

const PRIME = 0x01000193;

/** What the four channels of a mask hold, in one pass over it. */
function fingerprints(mask: Uint8ClampedArray = new Uint8ClampedArray(0)): Fingerprint[] {
    const pixels = new Uint32Array(mask.buffer, mask.byteOffset, mask.length >> 2);

    const a = new Int32Array(4).fill(0x811c9dc5);

    const b = new Int32Array(4);

    const nonzero = new Int32Array(4);

    for (let n = 0; n < pixels.length; n++) {
        if (pixels[n] === 0) continue;

        const place = n << 8;

        const weight = (n & 0xffff) + 1;

        for (let c = 0; c < 4; c++) {
            const v = mask[n * 4 + c];

            if (v === 0) continue;

            nonzero[c]++;
            a[c] = Math.imul(a[c] ^ v ^ place, PRIME);
            b[c] += v * weight;
        }
    }

    return [0, 1, 2, 3].map((c) => ({ a: a[c], b: b[c], nonzero: nonzero[c] }));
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

/** Every byte that occurs in a row of a mask, put together as in a pixel: what a row does not hold needs no look at its points. */
function rowBytes(mask: Uint8ClampedArray, w: number, h: number): Uint8Array {
    const pixels = new Uint32Array(mask.buffer, mask.byteOffset, w * h);

    const rows = new Uint32Array(h);

    for (let y = 0; y < h; y++) {
        let all = 0;

        for (let i = y * w, end = i + w; i < end; i++) all |= pixels[i];

        rows[y] = all;
    }

    return new Uint8Array(rows.buffer);
}

/** A channel and where its rows hold something; null when it is empty. */
function readWithSpans(src: Uint8ClampedArray, channel: number, rows: Uint8Array, w: number): { field: Float32Array; spans: Spans } | null {
    const h = rows.length / 4;

    let made: { field: Float32Array; spans: Spans } | null = null;

    for (let y = 0; y < h; y++) {
        if (rows[y * 4 + channel] === 0) continue;

        made ??= { field: new Float32Array(w * h), spans: emptySpans(h) };

        const row = y * w;

        let first = row;

        while (src[first * 4 + channel] === 0) first++;

        let last = row + w - 1;

        while (src[last * 4 + channel] === 0) last--;

        for (let i = first; i <= last; i++) made.field[i] = UNIT[src[i * 4 + channel]];

        made.spans.from[y] = first - row;
        made.spans.to[y] = last + 1 - row;
    }

    return made;
}

export type BlurredChannel = (c: WorldChannel, sigma: number) => Float32Array;

/** By mask index. Whoever keeps them drops the entry of a mask that changes. */
export type MaskPrints = Map<number, Fingerprint[]>;

/**
 * Blurs a mask channel once per (channel, sigma); empty channels cost no blur. Channels that did not change are reused across
 * scatters, which `prints` tells; null = a map just made, there is nothing to reuse and nothing worth keeping.
 */
export function createBlurMemo(set: MaskSet, prints: MaskPrints | null = new Map()): BlurredChannel {
    const cache = new Map<string, Float32Array>();

    const { w, h } = set;

    const rows = new Map<number, Uint8Array>();

    const blur = (c: WorldChannel, sigma: number): Float32Array => {
        const { mask, channel } = worldSlot(c);

        const src = set.data[mask];

        if (src && !rows.has(mask)) rows.set(mask, rowBytes(src, w, h));

        const read = src && readWithSpans(src, channel, rows.get(mask) as Uint8Array, w);

        if (!read) return blankOf(w * h);

        blurInPlace(read.field, { w, h, sigma }, read.spans);

        return read.field;
    };

    function printOf(known: MaskPrints, c: WorldChannel): Fingerprint {
        const { mask, channel } = worldSlot(c);

        let of = known.get(mask);

        if (!of) known.set(mask, (of = fingerprints(set.data[mask])));

        return of[channel];
    }

    const reused = (known: MaskPrints, c: WorldChannel, sigma: number, key: string): Float32Array => {
        const fp = printOf(known, c);

        if (fp.nonzero === 0) return blankOf(w * h);

        const shared = `${key}:${w}x${h}`;

        const hit = sharedBlurs.get(shared);

        if (hit && hit.fp.a === fp.a && hit.fp.b === fp.b && hit.fp.nonzero === fp.nonzero) return hit.value;

        const value = blur(c, sigma);

        share(shared, fp, value);

        return value;
    };

    return (c, sigma) => {
        const key = `${c}:${sigma}`;

        let field = cache.get(key);

        if (!field) {
            field = prints ? reused(prints, c, sigma, key) : blur(c, sigma);
            cache.set(key, field);
        }

        return field;
    };
}
