import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import { stampManifestSchema } from '@/lib/schemas/terrain';
import { buildStampCatalog } from '@/scripts/terrain/build-stamp-catalog';

const FIXTURE = path.join(__dirname, 'fixtures/stamps');

const REAL_ROOT = 'public/assets/terrain/stamps';

const MAX_STAMP_BYTES = 60 * 1024;

const MAX_STYLE_BYTES = 6 * 1024 * 1024;

const STYLES = ['color', 'ink'] as const;

function copyFixture(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stamps-'));

    fs.cpSync(FIXTURE, dir, { recursive: true });

    return dir;
}

describe('buildStampCatalog (fixture)', () => {
    it('builds a schema-valid catalog from the folder layout and meta.json', () => {
        const data = buildStampCatalog({ root: FIXTURE });

        expect(stampManifestSchema.safeParse({ version: 1, styles: data }).success).toBe(true);
        expect(Object.keys(data.color)).toEqual(['mountain', 'tree']);
        expect(data.ink.tree.variants).toHaveLength(6);
        expect(data.color.mountain.variants[0]).toBe('/assets/terrain/stamps/color/mountain/00.webp');
        expect(data.color.mountain.baseScale).toBe(0.4);
    });

    it('fails listing categories that miss a style', () => {
        const dir = copyFixture();

        fs.rmSync(path.join(dir, 'ink/tree'), { recursive: true });

        expect(() => buildStampCatalog({ root: dir })).toThrow(/tree: no ink variants/);
    });

    it('fails listing categories with too few variants', () => {
        const dir = copyFixture();

        fs.rmSync(path.join(dir, 'color/mountain/05.webp'));

        expect(() => buildStampCatalog({ root: dir })).toThrow(/mountain: only 5 color variants/);
    });

    it('fails on a category without meta', () => {
        const dir = copyFixture();

        fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ mountain: { baseScale: 1, footprint: 0.1 } }));

        expect(() => buildStampCatalog({ root: dir })).toThrow(/tree: missing in meta.json/);
    });
});

describe('real stamp set', () => {
    it('has both styles with at least 6 variants for every category', () => {
        const categories = new Set([...Object.keys(STAMP_DATA.color), ...Object.keys(STAMP_DATA.ink)]);

        expect(categories.size).toBeGreaterThanOrEqual(16);

        for (const style of STYLES) {
            for (const cat of categories) {
                expect(STAMP_DATA[style][cat]?.variants.length, `${style}/${cat}`).toBeGreaterThanOrEqual(6);
            }
        }
    });

    it('lists only existing files within the weight budgets', () => {
        for (const style of STYLES) {
            let total = 0;

            for (const [cat, entry] of Object.entries(STAMP_DATA[style])) {
                for (const url of entry.variants) {
                    const file = path.join('public', url);

                    expect(fs.existsSync(file), url).toBe(true);

                    const size = fs.statSync(file).size;

                    expect(size, `${style}/${cat} ${url}`).toBeLessThanOrEqual(MAX_STAMP_BYTES);

                    total += size;
                }
            }

            expect(total, style).toBeLessThanOrEqual(MAX_STYLE_BYTES);
        }
    });

    it('is in sync with the folders and manifest.json', () => {
        const built = buildStampCatalog({ root: REAL_ROOT });

        expect(STAMP_DATA).toEqual(built);
        expect(JSON.parse(fs.readFileSync(path.join(REAL_ROOT, 'manifest.json'), 'utf8'))).toEqual({
            version: 1,
            styles: built,
        });
    });

    it('orders footprints mountain > hill > tree', () => {
        for (const style of STYLES) {
            const f = (c: string) => STAMP_DATA[style][c].footprint;

            expect(f('mountain')).toBeGreaterThan(f('hill'));
            expect(f('hill')).toBeGreaterThan(f('tree'));
        }
    });

    it('covers the types the world generator places', () => {
        for (const style of STYLES) {
            expect(STAMP_DATA[style].mountain).toBeDefined();
            expect(STAMP_DATA[style].volcano).toBeDefined();
        }
    });
});
