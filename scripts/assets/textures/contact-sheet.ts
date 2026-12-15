import sharp from 'sharp';

const TILE = 256;

const COLS = 6;

export async function renderContactSheet(
    tiles: readonly { key: string; webp: Buffer }[],
    scale = 0.6
): Promise<Buffer> {
    const cell = Math.round(TILE * 2 * scale);

    const rows = Math.ceil(tiles.length / COLS);

    const composites = await Promise.all(
        tiles.map(async ({ webp }, i) => {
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
                input: await sharp(quad).resize(cell, cell).toBuffer(),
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
