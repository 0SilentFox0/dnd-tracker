import { describe, expect, it } from 'vitest';

import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import { battleMapSaveSchema } from '@/lib/schemas/maps/battle-maps';
import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { CHUNK_CELLS } from '@/lib/utils/battle/map-storage/chunk-key';
import { buildBattleTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import { fromMap } from '@/lib/utils/terrain/convert/from-map';

const LAVA = 51;

const picture = {
    name: 'Cave',
    expectedVersion: 4,
    walls: ['0:0:e'],
    bars: ['1:1:e'],
    map: {
        cols: 6,
        rows: 6,
        background: 'https://cdn/photo.webp',
        opacity: 0.5,
        doors: { '2:2:e': { open: false, locked: true }, '3:3:e': { open: true } },
        blocked: ['4:4'],
        lights: [{ x: 1, y: 1, radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0.7 }],
        ambientLight: 'dim',
        weather: 'rain',
        motion: { axis: 'x', speed: 0.1 },
        moveColor: '#ff0000',
        biome: 'woodland',
        plainGrid: true,
        terrain: { '5:5': { kind: 'difficult' } },
    },
} as unknown as BattleMapSaveInput;

const dims = { cols: 6, rows: 6, grid: 'square' as const };

const opened = (save: BattleMapSaveInput) => fromMap({ ...save.map, walls: save.walls, bars: save.bars }, dims);

describe('fromMap', () => {
    it('a picture map keeps everything but the picture grid when its first terrain is saved', () => {
        const { scene, masks } = opened(picture);

        const saved = buildBattleTerrainSave({ save: picture, scene, masks });

        const { backgroundCols: _cols, backgroundRows: _rows, ...map } = saved.map;

        expect({ ...saved, map }).toEqual(picture);
        expect(battleMapSaveSchema.safeParse(saved).error?.issues).toBeUndefined();
    });

    it('starts on plain grass with a mask to paint on, and passes the schema', () => {
        const { scene, masks } = opened(picture);

        expect([scene.base, scene.materials]).toEqual(['grass', []]);
        expect(masks.data).toHaveLength(1);
        expect(() => terrainSceneSchema.parse(scene)).not.toThrow();
    });

    it('turns the look of a map into materials, and the save drops the look that would cover the picture', () => {
        const chunk = new Uint16Array(CHUNK_CELLS);

        chunk[0] = LAVA;

        const look = { floor: 2, wall: 'stone', paint: encodeFloors({ '0:0': chunk }) };

        const save = { ...picture, map: { ...picture.map, background: null, look } } as BattleMapSaveInput;

        const { scene, masks } = opened(save);

        expect(scene.materials).toHaveLength(1);

        const { map } = buildBattleTerrainSave({ save, scene, masks });

        expect(map).not.toHaveProperty('look');
        expect(map.terrain?.['0:0']).toMatchObject({ origin: 'art' });
    });
});
