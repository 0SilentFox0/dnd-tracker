import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/constants/map-art/stamps', () => {
    const defs: Record<string, unknown> = {
        wall: {
            id: 'wall',
            cols: 1,
            rows: 1,
            sight: true,
            blocks: { shape: 'rect', w: 1, h: 1 },
        },
    };

    return { stampDef: (id: string) => defs[id], isStampId: (id: string) => id in defs };
});

import { composeArtSave } from '../compose';
import { emptyScene } from '../scene';

import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import { lookLightsSchema } from '@/lib/schemas/maps/look-parts';
import { lightsOutsideMap } from '@/lib/utils/battle/look/bounds';

const save = {
    name: 'm',
    expectedVersion: 1,
    walls: ['9:9:e'],
    bars: [],
    map: {
        cols: 10,
        rows: 8,
        opacity: 1,
        background: 'old.png',
        gridOffset: { x: 0.2, y: 0.1 },
        blocked: ['1:1'],
        doors: {},
    },
} as unknown as BattleMapSaveInput;

const scene = {
    ...emptyScene(),
    walls: { '2:2:e': 'stone', '3:3:s': 'stone' },
    openings: { '3:3:s': { kind: 'door' as const, material: 'wood' } },
};

describe('composeArtSave', () => {
    it('applies the baked background and scene mechanics', () => {
        const out = composeArtSave({ save, scene, bakedUrl: 'baked.webp' });

        expect(out.map.background).toBe('baked.webp');
        expect(out.map.backgroundCols).toBe(10);
        expect(out.map.backgroundRows).toBe(8);
        expect(out.map.artBaked).toBe(true);
        expect(out.map).not.toHaveProperty('gridOffset');
        expect(out.walls).toEqual(['2:2:e']);
        expect(out.map.doors).toEqual({ '3:3:s': { open: false } });
        expect(out.map).not.toHaveProperty('blocked');
    });

    it('keeps the background without a baked url', () => {
        const out = composeArtSave({ save, scene });

        expect(out.map.background).toBe('old.png');
        expect(out.map.gridOffset).toEqual({ x: 0.2, y: 0.1 });
        expect(out.map.artBaked).toBeUndefined();
    });

    it('writes sightBlocked from stamps and drops a stale one otherwise', () => {
        const withSight = {
            ...scene,
            stamps: [
                { id: 'a', asset: 'wall', x: 450, y: 350, rot: 0, scale: 1, flip: false, z: 0 },
            ],
        };

        const staleSave = {
            ...save,
            map: { ...save.map, sightBlocked: ['9:9'] },
        } as unknown as BattleMapSaveInput;

        const out = composeArtSave({ save: staleSave, scene: withSight });

        expect(out.map.sightBlocked).toEqual(['4:3']);
        expect(out.map.blocked).toEqual(['4:3']);
        expect(composeArtSave({ save: staleSave, scene }).map).not.toHaveProperty(
            'sightBlocked'
        );
    });

    it('writes lights and ambientLight from the scene without a look', () => {
        const lit = {
            ...scene,
            lights: [{ id: 'l', x: 100, y: 120, radius: 300, color: '#ffaa00', intensity: 0.8 }],
            ambient: { ...scene.ambient, darkness: 0.7 },
        };

        const out = composeArtSave({ save, scene: lit, bakedUrl: 'baked.webp' });

        expect(out.map.lights).toEqual([
            { x: 1, y: 1, radius: 3, color: '#ffaa00', intensity: 0.8, flicker: 0 },
        ]);
        expect(out.map.ambientLight).toBe('darkness');
        expect(out.map).not.toHaveProperty('look');
    });

    it('converts scene units so the saved lights satisfy the look schema', () => {
        const lamp = (id: string, x: number, y: number, radius: number) => ({
            id,
            x,
            y,
            radius,
            color: '#ffaa00',
            intensity: 0.8,
        });

        const lit = {
            ...scene,
            lights: [
                lamp('a', 450, 350, 400),
                lamp('b', 950, 750, 9000),
                lamp('c', 5000, 5000, 400),
            ],
        };

        const { lights } = composeArtSave({ save, scene: lit }).map;

        expect(lights).toHaveLength(2);
        expect(() => lookLightsSchema.parse(lights)).not.toThrow();
        expect(lightsOutsideMap(save.map, lights)).toBe(false);
        expect(lights?.[0]).toMatchObject({ x: 4, y: 3, radius: 4 });
        expect(lights?.[1].radius).toBe(12);
    });

    it('uses dim for moderate darkness', () => {
        const out = composeArtSave({
            save,
            scene: { ...scene, ambient: { ...scene.ambient, darkness: 0.3 } },
        });

        expect(out.map.ambientLight).toBe('dim');
    });

    it('removes stale lights and ambientLight when the scene has none', () => {
        const stale = {
            ...save,
            map: {
                ...save.map,
                lights: [{ x: 1, y: 1, radius: 2, color: '#fff', intensity: 1, flicker: 0 }],
                ambientLight: 'darkness',
            },
        } as unknown as BattleMapSaveInput;

        const out = composeArtSave({ save: stale, scene });

        expect(out.map).not.toHaveProperty('lights');
        expect(out.map).not.toHaveProperty('ambientLight');
    });
});
