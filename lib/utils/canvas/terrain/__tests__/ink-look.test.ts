import { describe, expect, it } from 'vitest';

import { materialsFor } from '@/lib/constants/terrain';
import { GROUND_CHANNELS, type GroundChannel, WATER_CHANNELS, type WaterChannel } from '@/lib/constants/terrain/world-channels';
import { LAYER_FS } from '@/lib/utils/canvas/terrain/shaders';
import { WORLD_FS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';
import { worldSwatchColor } from '@/lib/utils/terrain/world/swatch-colors';
import type { TerrainMode, TerrainStyle } from '@/types/maps/terrain';

const between = (src: string, from: string, to: string) => {
    const at = src.indexOf(from);

    expect(at).toBeGreaterThan(-1);

    return src.slice(at, src.indexOf(to, at));
};

describe('parchment style: no material without a look', () => {
    it('battle ground draws the texture of the material, not bare paper', () => {
        const ink = between(LAYER_FS, 'if(uStyle>.5){', '\n  }');

        expect(ink).toContain('tex2(px)');
        expect(ink).toContain('uPal0');
    });

    it.each(['battle', 'location'] as const)('%s materials differ from each other in ink wherever they do in colour', (mode: TerrainMode) => {
        const lookalikes = (style: TerrainStyle) => {
            const seen = new Map<string, string[]>();

            for (const m of materialsFor(mode)) {
                const { texture } = m.look[style];

                expect(texture).toMatch(/^\/assets\/.+\.(webp|png)$/);
                seen.set(texture, [...(seen.get(texture) ?? []), m.id]);
            }

            return [...seen.values()].filter((ids) => ids.length > 1);
        };

        expect(lookalikes('ink')).toEqual(lookalikes('color'));
    });

    const ink = between(WORLD_FS, 'vec3 paper=vec3(.9,.83,.67)', '\n }\n o=outside');

    /** The weight each channel has in the shader. */
    const GROUNDS: Record<GroundChannel, string> = {
        desert: 'des',
        snow: 'snw',
        swamp: 'swp',
        jungle: 'jun',
        savanna: 'sav',
        volcanic: 'vol',
        badlands: 'bad',
        ash: 'ash',
        steppe: 'stp',
        glowmoss: 'gmo',
        crystal: 'crs',
        necrotic: 'nec',
        cave: 'cav',
    };

    const WATERS: Record<WaterChannel, string> = { shallow: 'shF', deep: 'dpF', ice: 'icF', cursed: 'cuF', lagoon: 'lgF' };

    it.each(GROUND_CHANNELS)('world ground %s is a wash of a texture of its own', (id) => {
        const layers = [...ink.matchAll(/inkGround\([^,]+(?:,\.96\))?,(\d+)\.,px,[\d.]+,[\d.]+\),(\w+)\*/g)].map(([, layer, weight]) => ({ layer, weight }));

        const own = layers.filter((l) => l.weight === GROUNDS[id]);

        expect(own).toHaveLength(1);
        expect(layers.filter((l) => l.layer === own[0].layer)).toHaveLength(1);
    });

    it.each(WATER_CHANNELS)('world water %s is marked with ink on the open sea', (id) => {
        expect(ink).toMatch(new RegExp(`water=mix\\(water[^;]*,ink,[^;]*${WATERS[id]}[*)]`));
    });

    it.each(['color', 'ink'] as const)('a %s tile of the world palette is never empty', (style) => {
        for (const id of ['grass', ...GROUND_CHANNELS, ...WATER_CHANNELS] as const) expect(worldSwatchColor(id, style)).toMatch(/^(#|rgb)/);
    });
});
