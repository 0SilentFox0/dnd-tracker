import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { GENERATED_TEXTURES } from '@/lib/constants/tilesets/catalog';

import { parseTextureCsv } from '../csv';
import { TILE_MAX_BYTES, TILE_SIZE } from '../encode';
import { renderLicenses } from '../licenses';
import {
    checkTextureLimits,
    edgeSeam,
    focusRatio,
    lumaStats,
} from '../metrics';

const OUT = join(process.cwd(), 'public/assets/textures');

const rows = parseTextureCsv(
    readFileSync(join(process.cwd(), 'docs/assets/texture-prompts/textures.csv'), 'utf8')
);

const MAX_TOTAL = 1.5 * 1024 * 1024;

describe('texture budget', () => {
    it('keeps every tile within size and dimensions', async () => {
        let total = 0;

        for (const row of rows) {
            const buf = readFileSync(join(OUT, `${row.key}.webp`));

            total += buf.length;
            expect(buf.length, row.key).toBeLessThanOrEqual(TILE_MAX_BYTES);

            const meta = await sharp(buf).metadata();

            expect([meta.width, meta.height], row.key).toEqual([TILE_SIZE, TILE_SIZE]);
        }

        expect(total).toBeLessThanOrEqual(MAX_TOTAL);
    });

    it('matches the catalog', () => {
        const catalog = new Set(
            GENERATED_TEXTURES.flatMap(([family, , variants]) =>
                Array.from({ length: variants }, (_, i) => `${family}-${i + 1}`)
            )
        );

        expect([...catalog].sort()).toEqual(rows.map((r) => r.key).sort());
    });

    it('keeps LICENSES.md equal to the generated one', () => {
        const current = readFileSync(join(OUT, 'LICENSES.md'), 'utf8');

        expect(renderLicenses(rows, current)).toBe(current);
    });

    it('passes the metric limits on committed assets', async () => {
        const failed: string[] = [];

        for (const row of rows) {
            const { data, info } = await sharp(join(OUT, `${row.key}.webp`))
                .raw()
                .toBuffer({ resolveWithObject: true });

            const px = new Uint8Array(data);

            const { mean, sigma } = lumaStats(px, info.width, info.height);

            const bad = checkTextureLimits(
                {
                    seam: edgeSeam(px, info.width, info.height),
                    mean,
                    sigma,
                    focus: focusRatio(px, info.width, info.height),
                },
                row.layer
            );

            const real = row.source === 'ambientcg' ? bad.filter((b) => b !== 'seam') : bad;

            if (real.length) failed.push(`${row.key}: ${real.join(',')}`);
        }

        expect(failed).toEqual([]);
    });
});
