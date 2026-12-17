import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    getMaterial,
    materialsFor,
    mergeMaterialSets,
    TERRAIN_MATERIALS,
} from '@/lib/constants/terrain';
import { CORE_MATERIALS } from '@/lib/constants/terrain/materials/core';
import { stampVariants } from '@/lib/constants/terrain/stamps';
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
