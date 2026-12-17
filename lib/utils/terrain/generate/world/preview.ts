import { getMaterial } from '@/lib/constants/terrain';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

function rgb(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16);

    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Flat-colour composite of the masks (material palette[0], z-order = index) for small previews. */
export function renderWorldPreview(scene: TerrainScene, masks: MaskSet): ImageData {
    const colors = scene.materials.map((id) => rgb(getMaterial(id).look[scene.style].palette[0]));

    const base = rgb(getMaterial(scene.base).look[scene.style].palette[0]);

    const out = new Uint8ClampedArray(masks.w * masks.h * 4);

    for (let i = 0; i < masks.w * masks.h; i++) {
        let [r, g, b] = base;

        colors.forEach(([cr, cg, cb], m) => {
            const a = masks.data[m >> 2][i * 4 + (m & 3)] / 255;

            r += (cr - r) * a;
            g += (cg - g) * a;
            b += (cb - b) * a;
        });

        out[i * 4] = r;
        out[i * 4 + 1] = g;
        out[i * 4 + 2] = b;
        out[i * 4 + 3] = 255;
    }

    return new ImageData(out, masks.w, masks.h);
}
