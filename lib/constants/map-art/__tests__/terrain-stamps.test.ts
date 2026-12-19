import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isStampId, isWaterStamp, PALETTE_STAMPS, stampDef } from '../stamps';
import {
    battleCells,
    TERRAIN_STAMPS,
    terrainStampDef,
    WATER_TERRAIN_CATEGORIES,
} from '../terrain-stamps';

import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import enStamps from '@/messages/en/mapStamps.json';
import ukStamps from '@/messages/uk/mapStamps.json';

const required = <T>(v: T | undefined): T => {
    if (v === undefined) throw new Error('missing');

    return v;
};

describe('terrain stamps in the map-art registry', () => {
    it('resolves terrain:<category>/<NN> through stampDef and isStampId', () => {
        const def = stampDef('terrain:boulder/00');

        expect(def?.file).toBe('/assets/terrain/stamps/color/boulder/00.webp');
        expect(def?.biome).toBe('terrain');
        expect(isStampId('terrain:boulder/00')).toBe(true);
        expect(isStampId('terrain:boulder/99')).toBe(false);
        expect(isStampId('terrain:nope/00')).toBe(false);
    });

    it('keeps legacy ids and has unique ids with existing files', () => {
        expect(stampDef('altar')?.biome).toBe('dungeon');
        expect(new Set(PALETTE_STAMPS.map((d) => d.id)).size).toBe(PALETTE_STAMPS.length);

        for (const d of TERRAIN_STAMPS) expect(existsSync(join(process.cwd(), 'public', d.file))).toBe(true);
    });

    it('uses the sprite file number, not the index, in the id', () => {
        const ids = Object.values(STAMP_DATA.color.castle.variants).map((f) => f.slice(-7, -5));

        expect(TERRAIN_STAMPS.filter((d) => d.category === 'castle').map((d) => d.id.split('/')[1])).toEqual(ids);
    });

    it('offers no ink style and no compass', () => {
        expect(TERRAIN_STAMPS.every((d) => d.file.includes('/color/'))).toBe(true);
        expect(TERRAIN_STAMPS.some((d) => d.category === 'wm-compass')).toBe(false);
    });

    it('puts wm-* decorations in the decor biome, several cells wide, and props at battle size', () => {
        const castle = terrainStampDef('terrain:wm-castle/00');

        expect(castle?.biome).toBe('decor');
        expect(castle?.cols).toBeGreaterThanOrEqual(4);
        expect(terrainStampDef('terrain:barrel/00')?.cols).toBe(1);
        expect(TERRAIN_STAMPS.filter((d) => d.category.startsWith('wm-')).every((d) => d.biome === 'decor')).toBe(true);
    });

    it('maps STAMP_BLOCKING to blocks and sight, inside the sprite box', () => {
        const castle = terrainStampDef('terrain:wm-castle/00');

        expect(castle?.sight).toBe(true);
        expect(castle?.blocks).toBeDefined();
        expect(terrainStampDef('terrain:wm-village/00')?.sight).toBeUndefined();
        expect(terrainStampDef('terrain:wm-village/00')?.blocks).toBeDefined();
        expect(terrainStampDef('terrain:bush-top/00')?.blocks).toBeUndefined();

        for (const d of TERRAIN_STAMPS) if (d.blocks) {
            expect(d.blocks.w).toBeLessThanOrEqual(d.cols);
            expect(d.blocks.h).toBeLessThanOrEqual(d.rows);
        }
    });

    it('derives battle size from baseScale for categories without a fixed size', () => {
        expect(battleCells('unknown-prop', 0.1)).toBe(1);
        expect(battleCells('unknown-prop', 0.6)).toBe(2);
        expect(battleCells('unknown-prop', 5)).toBe(3);
        expect(battleCells('wm-unknown', 0.3)).toBe(4);
    });

    it('flags water stamps from both catalogs', () => {
        expect(isWaterStamp(required(terrainStampDef('terrain:reef/00')))).toBe(true);
        expect(isWaterStamp(required(stampDef('cave-pool')))).toBe(true);
        expect(isWaterStamp(required(stampDef('altar')))).toBe(false);

        for (const c of WATER_TERRAIN_CATEGORIES) expect(Object.keys(STAMP_DATA.color)).toContain(c);
    });

    it('names every category in uk and en', () => {
        for (const catalog of [enStamps, ukStamps]) {
            const names = catalog.category as Record<string, string>;

            for (const d of TERRAIN_STAMPS) expect(names[d.category], d.category).toBeTruthy();
        }
    });
});

describe('terrain stamp blocking follows the fitted sprite', () => {
    it('is narrower in height for wide sprites and in width for tall ones', () => {
        const wide = required(terrainStampDef('terrain:mountain-range/00')?.blocks);

        expect(wide.w).toBeGreaterThan(wide.h);

        const tower = required(terrainStampDef('terrain:tower/01')?.blocks);

        expect(tower.h).toBeGreaterThanOrEqual(tower.w);
        expect(tower.w).toBeLessThanOrEqual(1.1);
    });
});
