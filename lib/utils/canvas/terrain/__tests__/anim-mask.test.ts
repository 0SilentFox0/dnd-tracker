import { describe, expect, it } from 'vitest';

import { animMaskPixels } from '../bake';

import { animKindOf, getMaterial } from '@/lib/constants/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

function setup(materials: string[]) {
    const scene = emptyScene('battle', { w: 4, h: 1 }, 'color', 1, 'grass');

    scene.materials = materials;

    const masks = createMaskSet(4, 1, 1);

    return { scene, masks };
}

describe('animMaskPixels', () => {
    it('groups animated materials into water and lava kinds', () => {
        expect(animKindOf(getMaterial('water'))).toBe('water');
        expect(animKindOf(getMaterial('shallow-water'))).toBe('water');
        expect(animKindOf(getMaterial('lava'))).toBe('lava');
        expect(animKindOf(getMaterial('grass'))).toBeNull();
    });

    it('is null without animated materials', () => {
        const { scene, masks } = setup(['stone']);

        expect(animMaskPixels(scene, masks)).toBeNull();
    });

    it('writes union in R, water in G, lava in B, alpha 255', () => {
        const { scene, masks } = setup(['water', 'lava']);

        masks.data[0][0 * 4 + 0] = 200;
        masks.data[0][1 * 4 + 1] = 120;
        masks.data[0][2 * 4 + 0] = 90;
        masks.data[0][2 * 4 + 1] = 250;

        const px = animMaskPixels(scene, masks)!;

        const at = (x: number) => [...px.rgba.slice(x * 4, x * 4 + 4)];

        expect(at(0)).toEqual([200, 200, 0, 255]);
        expect(at(1)).toEqual([120, 0, 120, 255]);
        expect(at(2)).toEqual([250, 90, 250, 255]);
        expect(at(3)).toEqual([0, 0, 0, 255]);
    });
});
