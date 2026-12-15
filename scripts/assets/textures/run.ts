import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

import { renderContactSheet } from './contact-sheet';
import { parseTextureCsv } from './csv';
import { encodeTile } from './encode';
import { renderLicenses } from './licenses';
import { edgeSeam, focusRatio, lumaStats } from './metrics';

const ROOT = process.cwd();

const CSV = join(ROOT, 'docs/assets/texture-prompts/textures.csv');

const OUT = join(ROOT, 'public/assets/textures');

const LICENSES = join(OUT, 'LICENSES.md');

// usage: run.ts <raw-dir> [--sheet <out.png>] [--only key,key]
async function main(): Promise<number> {
    const [rawDir, ...args] = process.argv.slice(2);

    const flag = (name: string) => {
        const i = args.indexOf(name);

        return i < 0 ? undefined : args[i + 1];
    };

    if (!rawDir) {
        console.error('usage: run.ts <raw-dir> [--sheet out.png] [--only a,b]');

        return 1;
    }

    const only = flag('--only')?.split(',');

    const rows = parseTextureCsv(readFileSync(CSV, 'utf8'));

    const todo = rows.filter(
        (r) => r.source === 'flux' && (!only || only.includes(r.key))
    );

    mkdirSync(OUT, { recursive: true });

    const tiles: { key: string; webp: Buffer }[] = [];

    let total = 0;

    for (const row of todo) {
        let webp: Buffer;

        try {
            webp = await encodeTile(readFileSync(join(rawDir, `${row.key}.png`)));
        } catch (e) {
            console.error(`FAIL ${row.key}: ${(e as Error).message}`);

            continue;
        }

        writeFileSync(join(OUT, `${row.key}.webp`), webp);

        const { data, info } = await sharp(webp)
            .raw()
            .toBuffer({ resolveWithObject: true });

        const px = new Uint8Array(data);

        const { mean, sigma } = lumaStats(px, info.width, info.height);

        total += webp.length;
        tiles.push({ key: row.key, webp });

        console.log(
            `${row.key} ${(webp.length / 1024).toFixed(1)} KiB seam=${edgeSeam(px, info.width, info.height).toFixed(3)} mean=${mean.toFixed(2)} sigma=${sigma.toFixed(2)} focus=${focusRatio(px, info.width, info.height).toFixed(2)}`
        );
    }

    console.log(`total ${(total / 1024).toFixed(1)} KiB, ${tiles.length} tiles`);

    const sheet = flag('--sheet');

    if (sheet && tiles.length)
        writeFileSync(sheet, await renderContactSheet(tiles));

    writeFileSync(LICENSES, renderLicenses(rows, readFileSync(LICENSES, 'utf8')));

    return 0;
}

main().then(
    (code) => process.exit(code),
    (e) => {
        console.error(e);
        process.exit(1);
    }
);
