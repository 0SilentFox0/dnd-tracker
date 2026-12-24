import { UvttImportError } from './import-error';

const MAX_IMAGE_BYTES = 72 * 1024 * 1024;

const MAX_IMAGE_SIDE = 12_000;

const MAX_IMAGE_PIXELS = 120_000_000;

const HEADER_CHARS = 64;

function decodeHeader(payload: string): Uint8Array {
    const head = payload.slice(0, HEADER_CHARS);

    try {
        return Uint8Array.from(atob(head), (char) => char.charCodeAt(0));
    } catch {
        throw new UvttImportError(
            'The embedded map image is not valid base64.'
        );
    }
}

export function base64Image(value: unknown): {
    src: string;
    bytes: number;
    width: number;
    height: number;
} {
    if (typeof value !== 'string' || value.length === 0)
        throw new UvttImportError('The UVTT file has no embedded map image.');

    const match = /^data:image\/(png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
        value
    );

    const rawPayload = match?.[2] ?? (value.startsWith('data:') ? null : value);

    const payload =
        rawPayload && /\s/.test(rawPayload)
            ? rawPayload.replace(/\s+/g, '')
            : rawPayload;

    if (!payload || payload.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3))
        throw new UvttImportError(
            'The embedded image is invalid or larger than 72 MiB.'
        );

    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(payload) || payload.length % 4 === 1)
        throw new UvttImportError(
            'The embedded map image is not valid base64.'
        );

    const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;

    const bytes = Math.floor((payload.length * 3) / 4) - padding;

    if (!bytes || bytes > MAX_IMAGE_BYTES)
        throw new UvttImportError(
            'The embedded image is invalid or larger than 72 MiB.'
        );

    const data = decodeHeader(payload);

    let width = 0;

    let height = 0;

    let mime = match ? `image/${match[1]}` : '';

    if (data.length >= 24 && data[0] === 0x89 && data[1] === 0x50) {
        mime = 'image/png';

        const view = new DataView(
            data.buffer,
            data.byteOffset,
            data.byteLength
        );

        width = view.getUint32(16);
        height = view.getUint32(20);
    } else if (
        data.length >= 30 &&
        String.fromCharCode(...data.slice(0, 4)) === 'RIFF' &&
        String.fromCharCode(...data.slice(8, 12)) === 'WEBP'
    ) {
        mime = 'image/webp';

        const kind = String.fromCharCode(...data.slice(12, 16));

        if (kind === 'VP8X' && data.length >= 30) {
            width = 1 + data[24] + (data[25] << 8) + (data[26] << 16);
            height = 1 + data[27] + (data[28] << 8) + (data[29] << 16);
        } else if (
            kind === 'VP8 ' &&
            data.length >= 30 &&
            data[23] === 0x9d &&
            data[24] === 0x01 &&
            data[25] === 0x2a
        ) {
            width = (data[26] | (data[27] << 8)) & 0x3fff;
            height = (data[28] | (data[29] << 8)) & 0x3fff;
        } else if (kind === 'VP8L' && data.length >= 25 && data[20] === 0x2f) {
            width = 1 + data[21] + ((data[22] & 0x3f) << 8);
            height =
                1 +
                (data[22] >> 6) +
                (data[23] << 2) +
                ((data[24] & 0x0f) << 10);
        }
    }

    if (
        !width ||
        !height ||
        width > MAX_IMAGE_SIDE ||
        height > MAX_IMAGE_SIDE ||
        width * height > MAX_IMAGE_PIXELS
    )
        throw new UvttImportError(
            'The embedded image dimensions exceed 12000 px per side or 120 MP.'
        );

    return { src: `data:${mime};base64,${payload}`, bytes, width, height };
}
