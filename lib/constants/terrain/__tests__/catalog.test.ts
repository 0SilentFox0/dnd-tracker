import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { BLOCKED_MATERIALS } from '@/lib/constants/map-art/materials';
import { STAMPS } from '@/lib/constants/map-art/stamps';
import {
    animKindOf,
    getMaterial,
    materialsFor,
    mergeMaterialSets,
    TERRAIN_MATERIALS,
} from '@/lib/constants/terrain';
import { BATTLE_MATERIALS, LEGACY_FLOOR_TO_MATERIAL } from '@/lib/constants/terrain/materials/battle';
import { CORE_MATERIALS } from '@/lib/constants/terrain/materials/core';
import { WORLD_MATERIALS } from '@/lib/constants/terrain/materials/world';
import { STAMP_BLOCKING, STAMP_CATALOG, stampImage, stampVariants } from '@/lib/constants/terrain/stamps';
import { STAMP_DATA } from '@/lib/constants/terrain/stamps-data';
import { stampManifestSchema } from '@/lib/schemas/terrain';

describe('terrain materials', () => {
    it('throws on duplicate ids when merging', () => {
        expect(() => mergeMaterialSets(CORE_MATERIALS, CORE_MATERIALS)).toThrow();
    });

    it('has both looks and existing textures for every material', () => {
        for (const m of Object.values(TERRAIN_MATERIALS)) {
            for (const look of [m.look.color, m.look.ink]) {
                expect(look).toBeDefined();

                if (look.texture.startsWith('/assets/terrain/textures/roof-')) {
                    continue;
                }

                expect(
                    fs.existsSync(path.join('public', look.texture)),
                    look.texture
                ).toBe(true);
            }
        }
    });

    it('filters by mode', () => {
        for (const m of materialsFor('battle')) {
            expect(m.modes).toContain('battle');
        }
    });

    it('getMaterial throws on unknown id', () => {
        expect(getMaterial('grass').id).toBe('grass');
        expect(() => getMaterial('nope')).toThrow();
    });
});

describe('terrain stamps', () => {
    it('returns [] for an unknown category', () => {
        expect(stampVariants('color', 'nonexistent')).toEqual([]);
    });

    it('resolves the legacy forest type to tree', () => {
        expect(stampVariants('color', 'forest')).toEqual(stampVariants('color', 'tree'));
    });

    it('generated data matches the manifest schema', () => {
        expect(
            stampManifestSchema.safeParse({ version: 1, styles: STAMP_DATA })
                .success
        ).toBe(true);
    });

    it('committed manifest.json matches the schema', () => {
        const raw = JSON.parse(
            fs.readFileSync('public/assets/terrain/stamps/manifest.json', 'utf8')
        );

        expect(stampManifestSchema.safeParse(raw).success).toBe(true);
    });
});

describe('material sets', () => {
    it('merge without duplicate ids and share one definition per mixed-mode id', () => {
        const merged = mergeMaterialSets(CORE_MATERIALS, WORLD_MATERIALS, BATTLE_MATERIALS);

        for (const id of ['forest-floor', 'snow', 'swamp', 'tundra']) {
            expect(merged[id].modes).toEqual(expect.arrayContaining(['world', 'battle']));
        }
    });

    it('keeps legacy floor mapping on existing ids', () => {
        for (const id of Object.values(LEGACY_FLOOR_TO_MATERIAL)) expect(TERRAIN_MATERIALS[id]).toBeDefined();
    });
});

describe('legacy stamps', () => {
    it('resolve map-art stamps and blocked sprites to a file with cell size', () => {
        const stamp = STAMPS[0];

        expect(stampImage('color', { t: `legacy:${stamp.id}`, v: 0 })).toEqual({
            file: stamp.file,
            cells: { cols: stamp.cols, rows: stamp.rows },
        });

        const blocked = BLOCKED_MATERIALS.find((m) => m.sprite);

        if (!blocked) throw new Error('no blocked sprite');

        expect(stampImage('ink', { t: `legacy:${blocked.id}`, v: 0 })).toEqual({
            file: blocked.sprite,
            cells: { cols: 1, rows: 1 },
        });
    });

    it('returns null for unknown legacy ids', () => {
        expect(stampImage('color', { t: 'legacy:nope', v: 0 })).toBeNull();

        const files = stampVariants('ink', 'mountain-range');

        expect(stampImage('ink', { t: 'mountain-range', v: files.length + 1 })).toEqual({ file: files[1] });
        expect(stampImage('ink', { t: 'nope', v: 3 })).toBeNull();
    });
});

describe('animKindOf', () => {
    it('prefers an explicit kind over the pulse heuristic', () => {
        const base = TERRAIN_MATERIALS.lava;

        expect(animKindOf(base)).toBe('lava');
        expect(animKindOf({ ...base, animKind: 'water' })).toBe('water');
        expect(animKindOf({ ...base, animKind: undefined })).toBe('lava');
    });
});

describe('STAMP_BLOCKING', () => {
    it('only names categories that exist once the stamp manifest has entries', () => {
        for (const style of ['color', 'ink'] as const) {
            const categories = Object.keys(STAMP_CATALOG[style]);

            if (categories.length === 0) continue;

            for (const key of Object.keys(STAMP_BLOCKING)) expect(categories).toContain(key);
        }
    });
});
