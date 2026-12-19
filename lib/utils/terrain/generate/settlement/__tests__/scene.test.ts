import { describe, expect, it, vi } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/terrain';
import { DEFAULT_LOCATION_PARAMS, generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';

const names = vi.fn(() => ({ name: 'Wilby', subtitle: 'Village' }));

const req = (w: number, h: number) => ({ seed: 42, size: { w, h }, style: 'color' as const });

describe('generateLocationScene', () => {
    it('generates the same model for the dialog preview and the full-size scene', () => {
        const preview = generateLocationScene(req(1024, 732), DEFAULT_LOCATION_PARAMS, names);

        const full = generateLocationScene(req(4096, 2926), DEFAULT_LOCATION_PARAMS, names);

        expect(preview.scene.settlement).toEqual(full.scene.settlement);
        expect(preview.scene.size).not.toEqual(full.scene.size);
    });

    it('terrainOnly leaves no houses but keeps the water', () => {
        const { scene } = generateLocationScene(req(4096, 2926), { ...DEFAULT_LOCATION_PARAMS, terrainOnly: true }, names);

        expect(scene.settlement?.houses).toEqual([]);
        expect(scene.settlement?.river).not.toBeNull();
    });

    it('resolves the name from the generator syllables and stores it on the model', () => {
        names.mockClear();

        const { scene } = generateLocationScene(req(4096, 2926), DEFAULT_LOCATION_PARAMS, names);

        expect(names).toHaveBeenCalledWith({ prefix: expect.any(Number), suffix: expect.any(Number) }, 'village');
        expect(scene.settlement).toMatchObject({ name: 'Wilby', subtitle: 'Village' });
    });

    it('produces a scene the schema accepts, with one mask layer', () => {
        const { scene, masks } = generateLocationScene(req(4096, 2926), { ...DEFAULT_LOCATION_PARAMS, kind: 'city', size: 'large' }, names);

        expect(() => terrainSceneSchema.parse(scene)).not.toThrow();
        expect(masks.data).toHaveLength(1);
    });
});
