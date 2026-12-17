import { describe, expect, it } from 'vitest';

import { TERRAIN_MATERIALS } from '@/lib/constants/terrain';
import { buildLayerUniforms } from '@/lib/utils/canvas/terrain/uniforms';
import { emptyScene } from '@/lib/utils/terrain/scene';

const ids = Object.keys(TERRAIN_MATERIALS);

function sceneWith(count: number, masks: number, style: 'color' | 'ink' = 'color') {
    const scene = emptyScene('location', { w: 64, h: 64 }, style, 1, ids[0]);

    scene.materials = Array.from({ length: count }, (_, i) => ids[i % ids.length]);
    scene.masks = Array.from({ length: masks }, (_, i) => `m${i}`);

    return scene;
}

describe('buildLayerUniforms', () => {
    it('keeps z order of materials', () => {
        const { layers } = buildLayerUniforms(sceneWith(3, 1));

        expect(layers.map((l) => l.z)).toEqual([1, 2, 3]);
        expect(layers.map((l) => l.materialId)).toEqual(
            [0, 1, 2].map((i) => ids[i % ids.length]),
        );
    });

    it('maps material 5 to mask 1 channel 1', () => {
        const { layers } = buildLayerUniforms(sceneWith(6, 2));

        expect(layers[5]).toMatchObject({ maskUnit: 1, channel: 1 });
    });

    it('uses the ink look for ink style', () => {
        const scene = sceneWith(1, 1, 'ink');

        const { layers, base } = buildLayerUniforms(scene);

        const look = TERRAIN_MATERIALS[ids[0]].look.ink;

        expect(layers[0].textureKey).toBe(look.texture);
        expect(Array.from(base.palette.slice(0, 3))).toHaveLength(3);
        expect(layers[0].palette).toHaveLength(9);
    });

    it('yields base only when there are no masks', () => {
        const { layers, base } = buildLayerUniforms(sceneWith(3, 0));

        expect(layers).toEqual([]);
        expect(base.materialId).toBe(ids[0]);
    });
});
