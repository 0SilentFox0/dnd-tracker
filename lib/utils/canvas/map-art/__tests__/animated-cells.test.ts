import { describe, expect, it } from 'vitest';

import { animatedFloorGroups, floorAnimationMode } from '../animated-cells';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';

const lava = FLOOR_MATERIALS.find((m) => m.key === 'floor-lava004')!.code;

const water = FLOOR_MATERIALS.find((m) => m.key === 'water-shallow-1')!.code;

const stone = FLOOR_MATERIALS.find((m) => !m.animation)!.code;

const map = { cols: 3, rows: 2, gridType: 'square' } as const;

function sceneWith(codes: Record<string, number>) {
    const cells = new Uint16Array(256);

    for (const [k, code] of Object.entries(codes)) {
        const [x, y] = k.split(',').map(Number);

        cells[y * 16 + x] = code;
    }

    return { ...emptyScene(), floors: encodeFloors({ '0:0': cells }) };
}

describe('animatedFloorGroups', () => {
    it('lists only animated floor cells, grouped by code', () => {
        const groups = animatedFloorGroups(
            sceneWith({ '0,0': lava, '1,0': stone, '2,1': lava }),
            map
        );

        expect(groups).toHaveLength(1);
        expect(groups[0].code).toBe(lava);
        expect(groups[0].cells).toEqual([
            { x: 0, y: 0 },
            { x: 2, y: 1 },
        ]);
    });

    it('groups emission-less water cells too', () => {
        const groups = animatedFloorGroups(
            sceneWith({ '0,0': water, '1,0': lava }),
            map
        );

        expect(groups.map((g) => g.code).sort()).toEqual([lava, water].sort());
    });

    it('is empty without animated floors and ignores cells outside the map', () => {
        expect(animatedFloorGroups(sceneWith({ '0,0': stone }), map)).toEqual([]);
        expect(animatedFloorGroups(sceneWith({ '5,5': lava }), map)).toEqual([]);
    });
});

describe('floorAnimationMode', () => {
    it('maps fog quality to a layer mode', () => {
        expect(floorAnimationMode('live', true)).toBe('live');
        expect(floorAnimationMode('still', true)).toBe('still');
        expect(floorAnimationMode('flat', true)).toBe('static');
        expect(floorAnimationMode('live', false)).toBe('static');
    });
});
