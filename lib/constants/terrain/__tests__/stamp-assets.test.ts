import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { STAMP_SIZES } from '@/lib/constants/terrain/stamp-sizes';
import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import { stampManifestSchema } from '@/lib/schemas/maps/terrain';
import { buildStampCatalog, COLOR_ONLY_PREFIX, MIN_VARIANTS, readStampSizes } from '@/scripts/terrain/build-stamp-catalog';

const FIXTURE = path.join(__dirname, 'fixtures/stamps');

const REAL_ROOT = 'public/assets/terrain/stamps';

const MAX_STAMP_BYTES = 60 * 1024;

const MAX_STYLE_BYTES = 6.5 * 1024 * 1024;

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

        const dir2 = path.join(dir, 'color/mountain');

        for (const f of fs.readdirSync(dir2).sort().slice(MIN_VARIANTS - 1)) fs.rmSync(path.join(dir2, f));

        expect(() => buildStampCatalog({ root: dir })).toThrow(new RegExp(`mountain: only ${MIN_VARIANTS - 1} color variants`));
    });

    it('builds settlement sprites (st-*) from color only', () => {
        const dir = copyFixture();

        fs.cpSync(path.join(dir, 'color/tree'), path.join(dir, 'color/st-well'), { recursive: true });
        fs.writeFileSync(
            path.join(dir, 'meta.json'),
            JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')), 'st-well': { baseScale: 0.1, footprint: 0.01 } })
        );

        const data = buildStampCatalog({ root: dir });

        expect(data.color['st-well'].variants.length).toBeGreaterThanOrEqual(MIN_VARIANTS);
        expect(data.ink['st-well']).toBeUndefined();

        fs.cpSync(path.join(dir, 'ink/tree'), path.join(dir, 'ink/st-well'), { recursive: true });

        expect(() => buildStampCatalog({ root: dir })).toThrow(/st-well: ink variants are not allowed/);
    });

    it('fails on a category without meta', () => {
        const dir = copyFixture();

        fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ mountain: { baseScale: 1, footprint: 0.1 } }));

        expect(() => buildStampCatalog({ root: dir })).toThrow(/tree: missing in meta.json/);
    });
});

describe('real stamp set', () => {
    it('has both styles with at least MIN_VARIANTS variants for every category', () => {
        const categories = new Set([...Object.keys(STAMP_DATA.color), ...Object.keys(STAMP_DATA.ink)]);

        expect(categories.size).toBeGreaterThanOrEqual(16);

        for (const style of STYLES) {
            for (const cat of categories) {
                if (style === 'ink' && cat.startsWith(COLOR_ONLY_PREFIX)) continue;

                expect(STAMP_DATA[style][cat]?.variants.length, `${style}/${cat}`).toBeGreaterThanOrEqual(MIN_VARIANTS);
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

    it('knows the size of every picture (else: pnpm terrain:stamps)', async () => {
        expect(STAMP_SIZES).toEqual(await readStampSizes(STAMP_DATA));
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

const TEXTURES = 'public/assets/terrain/textures';

const MAX_TEXTURE_BYTES = 150 * 1024;

const EDGE = 8;

// Directional roof patterns (rows of tiles/shingles) exceed the seam threshold; they are filled per building, not tiled.
const NOT_TILEABLE = ['roof-lead', 'roof-moss', 'roof-shingle', 'roof-slate', 'roof-terracotta', 'roof-thatch'];

const ROOFS = ['thatch', 'shingle', 'slate', 'terracotta', 'lead', 'moss', 'stone'];

async function edgeDifference(file: string): Promise<number> {
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });

    const { width: w, height: h, channels: c } = info;

    const mean = (x0: number, y0: number, x1: number, y1: number) => {
        const sum = [0, 0, 0];

        for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
                for (let k = 0; k < 3; k++) sum[k] += data[(y * w + x) * c + k];
            }
        }

        return sum.map((v) => v / ((x1 - x0) * (y1 - y0)));
    };

    const dist = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

    return Math.max(
        dist(mean(0, 0, EDGE, h), mean(w - EDGE, 0, w, h)),
        dist(mean(0, 0, w, EDGE), mean(0, h - EDGE, w, h))
    );
}

describe('terrain textures', () => {
    it('ships every roof texture', () => {
        for (const r of ROOFS) {
            expect(fs.existsSync(path.join(TEXTURES, `roof-${r}.webp`)), r).toBe(true);
        }
    });

    it('keeps each texture within the weight budget', () => {
        for (const f of fs.readdirSync(TEXTURES).filter((n) => n.endsWith('.webp'))) {
            expect(fs.statSync(path.join(TEXTURES, f)).size, f).toBeLessThanOrEqual(MAX_TEXTURE_BYTES);
        }
    });

    it('tiles seamlessly (opposite 8 px edges differ by < 6/255)', async () => {
        const files = fs
            .readdirSync(TEXTURES)
            .filter((n) => n.endsWith('.webp') && !NOT_TILEABLE.includes(n.replace('.webp', '')));

        expect(files.length).toBeGreaterThan(0);

        for (const f of files) {
            expect(await edgeDifference(path.join(TEXTURES, f)), f).toBeLessThan(6);
        }
    });
});
