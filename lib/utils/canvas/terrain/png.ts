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
