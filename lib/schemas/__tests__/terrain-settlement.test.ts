import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/terrain';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

const house = (id: number) => ({
    id,
    x: 1,
    y: 1,
    w: 20,
    h: 10,
    a: 0,
    kind: 'house',
    rk: 'slate',
    tone: 1,
    tint: 'hsl(1,2%,3%)',
    ox: 0,
    oy: 0,
    ps: 0.12,
    hip: false,
    ht: 1,
    chim: false,
    chimS: [1, -1],
    dorm: 0,
    wear: false,
    wings: [],
});

describe('terrain settlement schema', () => {
    it('accepts an empty location scene', () => {
        expect(terrainSceneSchema.safeParse(emptyLocationScene({ w: 4096, h: 2926 }, 3)).success).toBe(true);
    });

    it('rejects a settlement outside location mode', () => {
        const scene = { ...emptyLocationScene({ w: 4096, h: 2926 }, 3), mode: 'world' as const };

        expect(terrainSceneSchema.safeParse(scene).success).toBe(false);
    });

    it('rejects more than 20000 houses', () => {
        const scene = emptyLocationScene({ w: 4096, h: 2926 }, 3);

        scene.settlement!.houses = Array.from({ length: 20001 }, (_, i) => house(i)) as never;

        expect(terrainSceneSchema.safeParse(scene).success).toBe(false);
    });

    it('accepts a house', () => {
        const scene = emptyLocationScene({ w: 4096, h: 2926 }, 3);

        scene.settlement!.houses = [house(1)] as never;

        expect(terrainSceneSchema.safeParse(scene).success).toBe(true);
    });
});
