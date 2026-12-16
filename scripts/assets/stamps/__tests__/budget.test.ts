import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { STAMP_DATA } from '@/lib/constants/map-art/stamps-data';

import { parseStampsCsv, rowToDef } from '../csv';
import { STAMP_MAX_BYTES } from '../slice';

const DIR = join(process.cwd(), 'public/assets/map-stamps');

const TOTAL_BUDGET = 2 * 1024 * 1024;

const files = readdirSync(DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
        readdirSync(join(DIR, d.name)).map((f) => ({
            url: `/assets/map-stamps/${d.name}/${f}`,
            path: join(DIR, d.name, f),
        }))
    )
    .filter((f) => f.url.endsWith('.webp'));

const rows = parseStampsCsv(
    readFileSync(join(process.cwd(), 'docs/assets/stamp-prompts/stamps.csv'), 'utf8')
).map(rowToDef);

describe('map stamp budget', () => {
    it('keeps every file under the per-file cap and the total under budget', () => {
        const sizes = files.map((f) => statSync(f.path).size);

        for (const [i, size] of sizes.entries())
            expect(size, files[i].url).toBeLessThanOrEqual(STAMP_MAX_BYTES);

        expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(TOTAL_BUDGET);
    });

    it('has a csv row and a STAMP_DATA entry for every file', () => {
        const csvFiles = new Set(rows.map((r) => r.file));

        const dataFiles = new Set(STAMP_DATA.map((d) => d.file));

        for (const f of files) {
            expect(csvFiles.has(f.url), `csv: ${f.url}`).toBe(true);
            expect(dataFiles.has(f.url), `data: ${f.url}`).toBe(true);
        }
    });
});
