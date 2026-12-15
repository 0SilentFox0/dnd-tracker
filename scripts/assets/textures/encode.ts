import sharp from 'sharp';

export const TILE_SIZE = 256;

export const TILE_MAX_BYTES = 24 * 1024;

const QUALITIES = [80, 70] as const;

export async function encodeTile(
    src: Buffer,
    maxBytes = TILE_MAX_BYTES
): Promise<Buffer> {
    const base = sharp(src)
        .resize(TILE_SIZE, TILE_SIZE, { fit: 'cover' })
        .removeAlpha();

    let size = 0;

    for (const quality of QUALITIES) {
        const out = await base
            .clone()
            .webp({ quality, effort: 6 })
            .toBuffer();

        if (out.length <= maxBytes) return out;

        size = out.length;
    }

    throw new Error(`Tile is ${size} B, over the ${maxBytes} B budget`);
}
