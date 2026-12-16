import { describe, expect, it } from 'vitest';

import {
    TILE_CATALOG,
    tileDefinition,
    toDefinition,
    validateTileIdsForLayer,
} from '../catalog';
import snapshot from './catalog-snapshot.json';

import enTileLabels from '@/messages/en/tileLabels.json';
import ukTileLabels from '@/messages/uk/tileLabels.json';

describe('tile catalog', () => {
    it('has unique ids, keys, and local raster asset files', () => {
        expect(new Set(TILE_CATALOG.map(({ id }) => id)).size).toBe(
            TILE_CATALOG.length
        );
        expect(new Set(TILE_CATALOG.map(({ key }) => key)).size).toBe(
            TILE_CATALOG.length
        );
        expect(
            new Set(
                TILE_CATALOG.map(({ assetFile }) => assetFile).filter(Boolean)
            ).size
        ).toBe(TILE_CATALOG.length - 11);
        expect(TILE_CATALOG.map(({ assetFile }) => assetFile)).toEqual(
            expect.arrayContaining([
                'tiles_stone-floor_1.png',
                'tiles_grass_1.png',
                'tiles_wood-planks_1.png',
                'tiles_wall-stone.png',
                'tiles_barrel.png',
                'tiles_door-wood-closed-cell.png',
            ])
        );
    });

    it('includes the complete local asset catalog for every layer', () => {
        expect({
            ground: TILE_CATALOG.filter((tile) => tile.layer === 'ground')
                .length,
            wallfill: TILE_CATALOG.filter((tile) => tile.layer === 'wallfill')
                .length,
            objects: TILE_CATALOG.filter((tile) => tile.layer === 'objects')
                .length,
            edgeArt: TILE_CATALOG.filter((tile) => tile.layer === 'edge-art')
                .length,
            effects: TILE_CATALOG.filter((tile) => tile.layer === 'effects')
                .length,
        }).toEqual({
            ground: 133,
            wallfill: 21,
            objects: 35,
            edgeArt: 7,
            effects: 11,
        });
    });

    it('keeps the first 154 entries identical to the snapshot', () => {
        expect(TILE_CATALOG.slice(0, 154)).toEqual(snapshot.slice(0, 154));
    });

    it('does not mark an explicitly generated texture as cc0', () => {
        const def = toDefinition(
            {
                key: 'x-1',
                layer: 'ground',
                assetFile: 'x-1.webp',
                assetUrl: '/assets/textures/x-1.webp',
                source: 'generated',
                license: 'Proprietary generated asset',
                autotile: 'ground-16',
            },
            0
        );

        expect(def.source).toBe('generated');
        expect(def.license).toBe('Proprietary generated asset');
        expect(def.autotile).toBe('ground-16');
        expect(def).not.toHaveProperty('attribution');
    });

    it('has Ukrainian and English labels for every tile', () => {
        for (const tile of TILE_CATALOG) {
            expect(
                ukTileLabels[tile.key as keyof typeof ukTileLabels]
            ).toBeTruthy();
            expect(
                enTileLabels[tile.key as keyof typeof enTileLabels]
            ).toBeTruthy();
        }
    });

    it('rejects IDs that do not belong to the selected layer', () => {
        expect(() =>
            validateTileIdsForLayer(new Uint16Array([1, 2]), 'ground')
        ).not.toThrow();
        expect(() =>
            validateTileIdsForLayer(new Uint16Array([5]), 'ground')
        ).toThrow(/not valid/i);
        expect(tileDefinition(999)).toBeUndefined();
    });
});

describe('tile catalog snapshot', () => {
    it('matches the frozen definition table', () => {
        expect(JSON.parse(JSON.stringify(TILE_CATALOG))).toEqual(snapshot);
    });
});
