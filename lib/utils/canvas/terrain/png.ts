const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);

    for (let n = 0; n < 256; n++) {
        let c = n;

        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;

        table[n] = c >>> 0;
    }

    return table;
})();

function crc32(bytes: Uint8Array): number {
    let c = 0xffffffff;

    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);

    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, body: Uint8Array): Uint8Array {
    const out = new Uint8Array(12 + body.length);

    const view = new DataView(out.buffer);

    view.setUint32(0, body.length);

    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);

    out.set(body, 8);
    view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));

    return out;
}

async function deflate(raw: Uint8Array): Promise<Uint8Array> {
    const stream = new Blob([raw as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));

    return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Hand-written encoder: canvas PNG export premultiplies alpha, which corrupts the 4th material channel.
export async function encodeMaskPng(
    data: Uint8ClampedArray,
    w: number,
    h: number,
): Promise<Blob> {
    const row = w * 4;

    const raw = new Uint8Array((row + 1) * h);

    for (let y = 0; y < h; y++) {
        raw.set(data.subarray(y * row, (y + 1) * row), y * (row + 1) + 1);
    }

    const ihdr = new Uint8Array(13);

    const view = new DataView(ihdr.buffer);

    view.setUint32(0, w);
    view.setUint32(4, h);
    ihdr.set([8, 6, 0, 0, 0], 8);

    const parts = [
        new Uint8Array(SIGNATURE),
        chunk('IHDR', ihdr),
        chunk('IDAT', await deflate(raw)),
        chunk('IEND', new Uint8Array(0)),
    ];

    return new Blob(parts as BlobPart[], { type: 'image/png' });
}

export async function maskKey(data: Uint8ClampedArray): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', data as BufferSource);

    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function inflate(compressed: Uint8Array): Promise<Uint8Array> {
    const stream = new Blob([compressed as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));

    return new Uint8Array(await new Response(stream).arrayBuffer());
}

function paeth(a: number, b: number, c: number): number {
    const p = a + b - c;

    const pa = Math.abs(p - a);

    const pb = Math.abs(p - b);

    const pc = Math.abs(p - c);

    if (pa <= pb && pa <= pc) return a;

    return pb <= pc ? b : c;
}

function unfilter(raw: Uint8Array, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
    const row = w * 4;

    // plain Uint8Array: Clamped would saturate instead of wrapping modulo 256
    const out = new Uint8Array(row * h);

    for (let y = 0; y < h; y++) {
        const type = raw[y * (row + 1)];

        const src = y * (row + 1) + 1;

        for (let i = 0; i < row; i++) {
            const left = i >= 4 ? out[y * row + i - 4] : 0;

            const up = y > 0 ? out[(y - 1) * row + i] : 0;

            const upLeft = y > 0 && i >= 4 ? out[(y - 1) * row + i - 4] : 0;

            let add: number;

            if (type === 0) add = 0;
            else if (type === 1) add = left;
            else if (type === 2) add = up;
            else if (type === 3) add = (left + up) >> 1;
            else if (type === 4) add = paeth(left, up, upLeft);
            else throw new Error('Unsupported PNG filter');

            out[y * row + i] = raw[src + i] + add;
        }
    }

    return new Uint8ClampedArray(out.buffer);
}

export async function decodeMaskPng(
    blob: Blob,
): Promise<{ data: Uint8ClampedArray; w: number; h: number }> {
    const bytes = new Uint8Array(await blob.arrayBuffer());

    if (SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error('Not a PNG');

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    let w = 0;

    let h = 0;

    let header = false;

    const idat: Uint8Array[] = [];

    for (let pos = 8; pos + 12 <= bytes.length; ) {
        const len = view.getUint32(pos);

        const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));

        const body = bytes.subarray(pos + 8, pos + 8 + len);

        if (type === 'IHDR') {
            w = view.getUint32(pos + 8);
            h = view.getUint32(pos + 12);

            if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) {
                throw new Error('Unsupported PNG format');
            }

            header = true;
        } else if (type === 'IDAT') idat.push(body);
        else if (type === 'IEND') break;

        pos += 12 + len;
    }

    if (!header || !w || !h || !idat.length) throw new Error('Malformed PNG');

    const joined = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));

    let at = 0;

    for (const c of idat) {
        joined.set(c, at);
        at += c.length;
    }

    const raw = await inflate(joined);

    if (raw.length < (w * 4 + 1) * h) throw new Error('Truncated PNG');

    return { data: unfilter(raw, w, h), w, h };
}
