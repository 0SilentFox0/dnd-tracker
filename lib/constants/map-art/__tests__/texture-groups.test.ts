import { describe, expect, it } from 'vitest';

import { FLOOR_MATERIALS } from '../materials';
import { TEXTURE_GROUPS, textureGroupOf } from '../texture-groups';

import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import maps from '@/messages/en/maps.json';
import mapsUk from '@/messages/uk/maps.json';

const floorTiles = FLOOR_MATERIALS.flatMap((material) => {
    const tile = TILE_CATALOG.find((def) => def.id === material.code);

    return tile ? [tile] : [];
});

describe('texture groups', () => {
    it('assigns every floor material tile to a group (extend FAMILIES for new tiles)', () => {
        const unmapped = floorTiles.filter((tile) => !textureGroupOf(tile));

        expect(unmapped.map((tile) => tile.key)).toEqual([]);
    });

    it('has no empty group', () => {
        const used = new Set(floorTiles.map(textureGroupOf));

        expect(TEXTURE_GROUPS.filter((id) => !used.has(id))).toEqual([]);
    });

    it('labels every group in uk and en', () => {
        for (const catalog of [maps, mapsUk]) {
            const labels = catalog.editor.tiles.group as Record<string, string>;

            for (const id of TEXTURE_GROUPS) expect(labels[id]).toBeTruthy();
        }
    });
});
