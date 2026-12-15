import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';

import { existingTilePaths, measureTile } from '../calibrate';
import { parseTextureCsv } from '../csv';
import { checkTextureLimits } from '../metrics';

// photographic CC0 textures are tileable by construction; their opposite-edge difference exceeds the AI-tile seam limit
const PHOTO_KEYS = new Set(
    parseTextureCsv(
        readFileSync('docs/assets/texture-prompts/textures.csv', 'utf8')
    )
        .filter((r) => r.source === 'ambientcg')
        .map((r) => `${r.key}.webp`)
);

// Legacy tiles predate TEXTURE_LIMITS: grandfathered with their exact failures; new tiles must pass.
const EXCEPTIONS: Record<string, string> = {
    'tiles_brick-floor_1.png': 'seam',
    'tiles_brick-floor_2.png': 'seam',
    'tiles_carpet-red_1.png': 'luma',
    'tiles_carpet-red_2.png': 'luma',
    'tiles_carpet-red_3.png': 'luma',
    'tiles_checker-tile_2.png': 'sigma',
    'tiles_checker-tile_3.png': 'sigma',
    'tiles_cobblestone_2.png': 'seam',
    'tiles_cracked-flagstone_1.png': 'seam',
    'tiles_cracked-flagstone_2.png': 'seam',
    'tiles_cracked-flagstone_3.png': 'seam',
    'tiles_dirt-path_3.png': 'seam',
    'tiles_dirt_1.png': 'seam',
    'tiles_forest-floor_1.png': 'luma',
    'tiles_forest-floor_2.png': 'luma',
    'tiles_forest-floor_3.png': 'luma',
    'tiles_gravel_1.png': 'sigma',
    'tiles_gravel_2.png': 'seam,sigma',
    'tiles_gravel_3.png': 'sigma',
    'tiles_ice_1.png': 'luma',
    'tiles_ice_2.png': 'luma',
    'tiles_ice_3.png': 'seam',
    'tiles_lava_2.png': 'luma',
    'tiles_magic-glyphs_1.png': 'luma',
    'tiles_magic-glyphs_2.png': 'luma',
    'tiles_magic-glyphs_3.png': 'luma',
    'tiles_marble-tile_1.png': 'seam,luma',
    'tiles_marble-tile_2.png': 'luma',
    'tiles_marble-tile_3.png': 'seam,luma',
    'tiles_mossy-stone_1.png': 'seam',
    'tiles_mossy-stone_3.png': 'seam',
    'tiles_mud_1.png': 'luma',
    'tiles_mud_2.png': 'luma',
    'tiles_mud_3.png': 'luma',
    'tiles_rubble_1.png': 'seam',
    'tiles_sand_3.png': 'luma',
    'tiles_snow_1.png': 'luma',
    'tiles_snow_2.png': 'luma',
    'tiles_snow_3.png': 'luma',
    'tiles_swamp_1.png': 'luma',
    'tiles_swamp_2.png': 'luma',
    'tiles_swamp_3.png': 'luma',
    'tiles_tall-grass_2.png': 'seam',
    'tiles_water-deep_2.png': 'luma',
    'tiles_water-deep_3.png': 'luma',
    'tiles_water-shallow_3.png': 'focus',
    'tiles_wood-planks-light_2.png': 'seam',
    'tiles_wood-planks_2.png': 'seam,luma',
    'tiles_wood-planks_3.png': 'seam,luma',
    'tiles_wall-brick.png': 'seam',
    'tiles_wall-cave.png': 'seam',
    'tiles_wall-ice.png': 'seam,luma',
    'tiles_wall-wood.png': 'seam',
    'floor-marble006.webp': 'luma',
    'floor-tiles074.webp': 'seam,sigma',
};


describe('TEXTURE_LIMITS on existing tiles', () => {
    const { ground, wallfill, textures } = existingTilePaths();

    const cases = [
        ...ground.map((p) => [p, 'ground'] as const),
        ...wallfill.map((p) => [p, 'wallfill'] as const),
        ...textures.map(
            (p) =>
                [p, basename(p).startsWith('wall-') ? 'wallfill' : 'ground'] as const
        ),
    ];

    it('fails only the grandfathered legacy tiles, with exactly the recorded checks', async () => {
        const failing: Record<string, string> = {};

        for (const [path, layer] of cases) {
            const failures = checkTextureLimits(
                await measureTile(path),
                layer
            ).filter((f) => !(f === 'seam' && PHOTO_KEYS.has(basename(path))));

            if (failures.length) failing[basename(path)] = failures.join(',');
        }

        expect(failing).toEqual(EXCEPTIONS);
    }, 60_000);
});
