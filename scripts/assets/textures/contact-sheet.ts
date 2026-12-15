import sharp from 'sharp';

const TILE = 256;

const COLS = 6;

const caption = (key: string, width: number) =>
    Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}"><rect y="${width - 18}" width="${width}" height="18" fill="#000" fill-opacity="0.7"/><text x="4" y="${width - 5}" font-family="monospace" font-size="11" fill="#fff">${key}</text></svg>`
    );

export async function renderContactSheet(
    tiles: readonly { key: string; webp: Buffer }[],
    scale = 0.6
): Promise<Buffer> {
    const cell = Math.round(TILE * 2 * scale);

    const rows = Math.ceil(tiles.length / COLS);

    const composites = await Promise.all(
        tiles.map(async ({ key, webp }, i) => {
            const quad = await sharp({
                create: {
                    width: TILE * 2,
                    height: TILE * 2,
                    channels: 3,
                    background: '#000',
                },
            })
                .composite(
                    [0, 1, 2, 3].map((n) => ({
                        input: webp,
                        left: (n % 2) * TILE,
                        top: Math.floor(n / 2) * TILE,
                    }))
                )
                .png()
                .toBuffer();

            return {
                input: await sharp(quad)
                    .resize(cell, cell)
                    .composite([{ input: caption(key, cell) }])
                    .toBuffer(),
                left: (i % COLS) * cell,
                top: Math.floor(i / COLS) * cell,
            };
        })
    );

    return sharp({
        create: {
            width: COLS * cell,
            height: Math.max(rows, 1) * cell,
            channels: 3,
            background: '#111',
        },
    })
        .composite(composites)
        .png()
        .toBuffer();
}
