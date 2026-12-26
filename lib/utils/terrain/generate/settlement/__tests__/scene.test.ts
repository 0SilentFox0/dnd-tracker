import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { DEFAULT_LOCATION_PARAMS, NAME_PARTS } from '@/lib/utils/terrain/generate/settlement/params';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';

const names = {
    prefix: Array.from({ length: NAME_PARTS.prefix }, (_, i) => `Pre${i}`),
    suffix: Array.from({ length: NAME_PARTS.suffix }, (_, i) => `suf${i}`),
    subtitle: 'Village',
};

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

    it('joins a prefix and a suffix of the given names, by the seed', () => {
        const nameOf = (seed: number) => generateLocationScene({ ...req(1024, 732), seed }, DEFAULT_LOCATION_PARAMS, names).scene.settlement;

        expect(nameOf(42)).toMatchObject({ name: expect.stringMatching(/^Pre\d+suf\d$/), subtitle: 'Village' });
        expect(nameOf(42)?.name).toBe(nameOf(42)?.name);
        expect(nameOf(43)?.name).not.toBe(nameOf(42)?.name);
    });

    it('produces a scene the schema accepts, with one mask layer', () => {
        const { scene, masks } = generateLocationScene(req(4096, 2926), { ...DEFAULT_LOCATION_PARAMS, kind: 'city', size: 'large' }, names);

        expect(() => terrainSceneSchema.parse(scene)).not.toThrow();
        expect(masks.data).toHaveLength(1);
    });
});
