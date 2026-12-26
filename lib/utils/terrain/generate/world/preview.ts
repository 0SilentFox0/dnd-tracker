import { type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { hexToRgb } from '@/lib/utils/terrain/color';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/maps/terrain';

const WATER = hexToRgb('#2f5c78');

const LAND = hexToRgb('#6b8a3e');

const BIOME_COLORS: readonly (readonly [WorldChannel, [number, number, number]])[] = [
    ['desert', hexToRgb('#d9b46a')],
    ['snow', hexToRgb('#eef3f8')],
    ['forest', hexToRgb('#3d5a2a')],
    ['mount', hexToRgb('#8a7a5e')],
    ['swamp', hexToRgb('#4a5a3a')],
    ['jungle', hexToRgb('#2f6b2a')],
    ['savanna', hexToRgb('#b8a85a')],
    ['volcanic', hexToRgb('#4a3a33')],
];

/** Flat-colour composite of the channel masks, for small previews without WebGL2. */
export function renderWorldPreview(_scene: TerrainScene, masks: MaskSet): ImageData {
    const out = new Uint8ClampedArray(masks.w * masks.h * 4);

    const land = worldSlot('land');

    const biomes = BIOME_COLORS.map(([c, rgb]) => ({ ...worldSlot(c), rgb }));

    for (let i = 0; i < masks.w * masks.h; i++) {
        let [r, g, b] = LAND;

        for (const { mask, channel, rgb } of biomes) {
            const a = masks.data[mask][i * 4 + channel] / 255;

            r += (rgb[0] - r) * a;
            g += (rgb[1] - g) * a;
            b += (rgb[2] - b) * a;
        }

        const l = masks.data[land.mask][i * 4 + land.channel] / 255;

        out[i * 4] = WATER[0] + (r - WATER[0]) * l;
        out[i * 4 + 1] = WATER[1] + (g - WATER[1]) * l;
        out[i * 4 + 2] = WATER[2] + (b - WATER[2]) * l;
        out[i * 4 + 3] = 255;
    }

    return new ImageData(out, masks.w, masks.h);
}
