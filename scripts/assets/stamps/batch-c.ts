import { createHash } from 'node:crypto';
import {
    existsSync,
    mkdirSync,
    readFileSync,
    writeFileSync,
} from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import sharp from 'sharp';

import type { StampRow } from './csv';
import { parseStampsCsv, rowToDef } from './csv';
import { STAMP_STYLE_CORE } from './prompts';
import { components, crop, keyMagenta, neutralizeShadow,normalize } from './slice';
import { validateStampBytes } from './validate';

const ROOT = process.cwd();

const API = 'http://127.0.0.1:7860/sdapi/v1/txt2img';

export const BATCH_C_IDS = [
    'skeleton-sprawled',
    'summoning-circle',
    'spike-trap',
    'cave-pool',
    'stalagmite',
    'crystal-cluster',
    'glowing-mushrooms',
    'fungus-giant',
    'roots-floor',
    'sewer-grate',
    'drain-channel',
    'mine-rails',
    'ore-vein',
    'pipe-broken',
    'mine-cart',
    'carpet-ornate',
    'rug-round',
    'rug-bear',
    'cellar-hatch',
    'tapestry-floor',
    'cobble-patch',
    'puddle-muddy',
    'flowers-patch',
    'mushroom-ring',
    'pond-small',
    'lily-pads',
    'bedroll',
    'grass-tall',
    'rock-flat',
    'stream-bend',
    'puddle-rain',
    'bones-animal',
    'nest-giant',
    'fallen-leaves',
    'swamp-bog',
];

const rowOf = (id: string): StampRow => {
    const row = parseStampsCsv(
        readFileSync(join(ROOT, 'docs/assets/stamp-prompts/stamps.csv'), 'utf8')
    ).find((r) => rowToDef(r).id === id);

    if (!row) throw new Error(`no csv row for ${id}`);

    return row;
};

const promptOf = (row: StampRow) => {
    const shape =
        row.cols > row.rows
            ? ' The object is wider than tall.'
            : row.rows > row.cols
              ? ' The object is taller than wide.'
              : '';

    const decal =
        row.layer === 'decal'
            ? ' It is a solid, fully filled shape with an opaque base and no holes or gaps, with no letters, runes or text.'
            : '';

    return `${STAMP_STYLE_CORE} A single game map object centered in the image, fully inside the frame with an empty margin of at least 15% of the image side on every side. The background around and behind the object must be bright saturated magenta #FF00FF everywhere, even next to very dark objects.${shape}${decal} Object: ${row.name}: ${row.prompt.replace(/\.$/, '')}.`;
};

const seedOf = (id: string, attempt: number) =>
    (parseInt(createHash('sha256').update(id).digest('hex').slice(0, 8), 16) %
        2_000_000_000) +
    attempt;

const post = (body: string) =>
    new Promise<{ images?: string[] }>((resolve, reject) => {
        const req = request(
            API,
            { method: 'POST', headers: { 'Content-Type': 'application/json' } },
            (res) => {
                const chunks: Buffer[] = [];

                res.on('data', (c: Buffer) => chunks.push(c));
                res.on('end', () =>
                    resolve(JSON.parse(Buffer.concat(chunks).toString()))
                );
            }
        );

        req.on('error', reject);
        req.end(body);
    });

async function generate(ids: string[], out: string, size: number, attempt: number) {
    mkdirSync(out, { recursive: true });

    for (const id of ids) {
        const file = join(out, `${id}.png`);

        if (existsSync(file)) continue;

        const t = Date.now();

        const json = await post(
            JSON.stringify({
                prompt: promptOf(rowOf(id)),
                width: size,
                height: size,
                steps: 8,
                seed: seedOf(id, attempt),
                batch_size: 1,
            })
        );

        const img = json.images?.[0];

        if (!img) {
            console.log(`FAIL ${id}: txt2img returned no image`);
            continue;
        }

        await sharp(
            Buffer.from(img.replace(/^data:[^,]+,/, ''), 'base64')
        ).toFile(file);

        console.log(`${id} ${((Date.now() - t) / 1000).toFixed(0)}s`);
    }
}

async function slice(ids: string[], dir: string, write: boolean) {
    const seen = new Map<string, string>();

    for (const id of ids) {
        const file = join(dir, `${id}.png`);

        if (!existsSync(file)) continue;

        const row = rowOf(id);

        const { data, info } = await sharp(file)
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });

        const corners = [0, info.width - 1].flatMap((x) =>
            [0, info.height - 1].map((y) => (y * info.width + x) * 4)
        );

        const bg = [0, 1, 2].map(
            (c) =>
                corners.map((i) => data[i + c]).sort((a, b) => a - b)[
                    Math.floor(corners.length / 2)
                ]
        );

        if (!(bg[0] > 120 && bg[2] > 60 && bg[1] < bg[0] * 0.5)) {
            console.log(`FAIL ${id}: background is not magenta (bg ${bg})`);
            continue;
        }

        const keyed = neutralizeShadow(
            keyMagenta(
            {
                width: info.width,
                height: info.height,
                data: new Uint8Array(data),
            },
            { bg }
            )
        );

        const boxes = components(keyed, 200);

        if (!boxes.length) {
            console.log(`FAIL ${id}: empty after keying (bg ${bg})`);
            continue;
        }

        const union = boxes.reduce((a, b) => ({
            x0: Math.min(a.x0, b.x0),
            y0: Math.min(a.y0, b.y0),
            x1: Math.max(a.x1, b.x1),
            y1: Math.max(a.y1, b.y1),
            area: a.area + b.area,
        }));

        let part = crop(keyed, union, 2);

        if (part.width > part.height !== row.cols > row.rows && row.cols !== row.rows) {
            const turned = await sharp(Buffer.from(part.data), {
                raw: { width: part.width, height: part.height, channels: 4 },
            })
                .rotate(90)
                .raw()
                .toBuffer({ resolveWithObject: true });

            part = {
                width: turned.info.width,
                height: turned.info.height,
                data: new Uint8Array(turned.data),
            };
        }

        const webp = await normalize(part, row.cols, row.rows);

        const errors = await validateStampBytes(webp, row, seen, id);

        console.log(
            `${errors.length ? 'FAIL' : 'ok  '} ${row.biome}/${id}.webp ${(webp.length / 1024).toFixed(1)} KiB bg=${bg} parts=${boxes.length} ${errors.join(', ')}`
        );

        if (write && !errors.length) {
            const outDir = join(ROOT, 'public/assets/map-stamps', row.biome);

            mkdirSync(outDir, { recursive: true });
            writeFileSync(join(outDir, `${id}.webp`), webp);
        }
    }
}

const [cmd, dir, ...args] = process.argv.slice(2);

const flag = (name: string) => {
    const i = args.indexOf(name);

    return i < 0 ? undefined : args[i + 1];
};

const ids = flag('--only')?.split(',') ?? BATCH_C_IDS;

const run =
    cmd === 'gen'
        ? generate(
              ids,
              dir,
              Number(flag('--size') ?? 1024),
              Number(flag('--attempt') ?? 0)
          )
        : cmd === 'slice'
          ? slice(ids, dir, args.includes('--write'))
          : Promise.reject(
                new Error(
                    'usage: batch-c <gen|slice> <dir> [--only a,b] [--size 1024] [--attempt 0] [--write]'
                )
            );

run.catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
});
