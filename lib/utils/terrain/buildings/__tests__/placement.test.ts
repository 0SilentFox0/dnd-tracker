import { describe, expect, it } from 'vitest';

import { resolvePlacement } from '@/lib/utils/terrain/buildings/placement';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

const scene: TerrainScene = {
    v: 1,
    mode: 'location',
    size: { w: 200, h: 200 },
    style: 'color',
    seed: 1,
    base: 'grass',
    materials: ['grass', 'river'],
    masks: [],
    stamps: [],
    paths: [{ kind: 'road', pts: [[0, 100], [200, 100]], w: 10 }],
    labels: [],
    fx: [],
    buildings: [],
};

const draft = { shape: 'rect' as const, roof: 'roof-slate', r: 0, kind: 'house' as const };

const masks = createMaskSet(200, 200, 1);

const at = (x: number, y: number) => ({ from: { x, y }, to: { x, y }, draft, snap: false, id: 'n' });

describe('resolvePlacement', () => {
    it('places a click with the default size', () => {
        const res = resolvePlacement(at(40, 40), scene, masks);

        expect(res.ok && [res.building.w, res.building.h]).toEqual([26, 18]);
    });

    it('sizes the building from a drag', () => {
        const res = resolvePlacement(
            { ...at(40, 40), to: { x: 80, y: 70 } },
            scene,
            masks
        );

        expect(res.ok && [res.building.x, res.building.y, res.building.w, res.building.h]).toEqual([60, 55, 40, 30]);
    });

    it('nudges off a road when a small shift is enough, refuses otherwise', () => {
        const near = resolvePlacement(at(100, 112), scene, masks);

        expect(near.ok).toBe(true);
        expect(resolvePlacement(at(100, 100), scene, masks)).toEqual({ ok: false, reason: 'collision' });
    });
});
