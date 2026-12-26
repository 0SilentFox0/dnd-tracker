import { describe, expect, it } from 'vitest';

import { scatterKeyOf } from '@/lib/utils/canvas/terrain/world/scatter/key';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainScene } from '@/types/maps/terrain';

describe('scatterKeyOf', () => {
    const base = { ...emptyWorldScene({ w: 400, h: 300 }, 'color', 7), stampLook: 'painted', worldScale: 1 } as TerrainScene;

    it('is stable across scene-only edits', () => {
        expect(scatterKeyOf({ ...base, labels: [], paths: [] })).toBe(scatterKeyOf(base));
    });

    it.each([
        ['seed', { seed: 8 }],
        ['style', { style: 'ink' }],
        ['world scale', { worldScale: 3 }],
        ['look', { stampLook: 'schematic' }],
        ['tone', { atlasTone: 'bright' }],
    ])('changes with the %s', (_name, patch) => {
        expect(scatterKeyOf({ ...base, ...patch } as TerrainScene)).not.toBe(scatterKeyOf(base));
    });
});
