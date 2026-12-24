import { describe, expect, it } from 'vitest';

import { composeArtSave } from '../compose';
import { decodeFloors, encodeFloors } from '../floors';
import { clipScene, emptyScene, hasSceneContent, sceneFromMap } from '../scene';

describe('clipScene', () => {
    const map = { cols: 10, rows: 10 };

    it('drops everything outside the map', () => {
        const chunks = {
            '0:0': new Uint16Array(256).fill(3),
            '1:0': new Uint16Array(256).fill(3),
        };

        const scene = {
            ...emptyScene(),
            floors: encodeFloors(chunks),
            walls: { '15:3:e': 'stone', '2:2:e': 'stone' },
            openings: {
                '15:3:e': { kind: 'door' as const, material: 'wood' },
                '2:2:e': { kind: 'door' as const, material: 'wood' },
            },
            blocked: { '12:12': null, '3:3': null },
            lights: [
                { id: 'a', x: 1500, y: 100, radius: 3, color: '#ffffff', intensity: 1 },
                { id: 'b', x: 100, y: 100, radius: 3, color: '#ffffff', intensity: 1 },
            ],
        };

        const out = clipScene(scene, map);

        expect(Object.keys(out.walls)).toEqual(['2:2:e']);
        expect(Object.keys(out.openings)).toEqual(['2:2:e']);
        expect(Object.keys(out.blocked)).toEqual(['3:3']);
        expect(out.lights.map((l) => l.id)).toEqual(['b']);
        expect(Object.keys(out.floors)).toEqual(['0:0']);

        const cells = decodeFloors(out.floors)['0:0'];

        expect(cells[9]).toBe(3);
        expect(cells[10]).toBe(0);
        expect(cells[10 * 16]).toBe(0);
    });

    it('drops an opening whose wall is gone', () => {
        const scene = {
            ...emptyScene(),
            openings: { '1:1:e': { kind: 'door' as const, material: 'wood' } },
        };

        expect(clipScene(scene, map).openings).toEqual({});
    });

    it('returns the same reference when nothing is clipped', () => {
        const scene = {
            ...emptyScene(),
            walls: { '2:2:e': 'stone' },
            blocked: { '3:3': null },
        };

        expect(clipScene(scene, map)).toBe(scene);
    });

    it('drops stamps outside the map and keeps the reference otherwise', () => {
        const st = (id: string, x: number, y: number) => ({
            id,
            asset: 'a',
            x,
            y,
            rot: 0,
            scale: 1,
            flip: false,
            z: 0,
        });

        const inside = { ...emptyScene(), stamps: [st('a', 100, 1000)] };

        expect(clipScene(inside, map)).toBe(inside);

        const out = clipScene(
            { ...emptyScene(), stamps: [st('a', 100, 100), st('b', 1001, 5), st('c', 5, -1)] },
            map
        );

        expect(out.stamps.map((s) => s.id)).toEqual(['a']);
    });
});

describe('hasSceneContent', () => {
    it('is false for an empty scene', () => {
        expect(hasSceneContent(emptyScene())).toBe(false);
    });

    it.each([
        ['floors', { floors: encodeFloors({ '0:0': new Uint16Array(256).fill(3) }) }],
        ['walls', { walls: { '1:1:e': 'stone' } }],
        ['openings', { openings: { '1:1:e': { kind: 'door' as const, material: 'wood' } } }],
        ['blocked', { blocked: { '1:1': null } }],
        ['lights', { lights: [{ id: 'a', x: 1, y: 1, radius: 3, color: '#ffffff', intensity: 1 }] }],
        ['stamps', { stamps: [{ id: 's', asset: 'bush', x: 1, y: 1, rot: 0, scale: 1, flip: false, z: 1 }] }],
        ['ambient darkness', { ambient: { tint: '#000000', darkness: 0.4 } }],
        ['ambient tint', { ambient: { tint: '#223355', darkness: 0 } }],
        ['hard edges', { hardEdges: true }],
        ['wall thickness', { wallThickness: 0.5 }],
    ])('is true with %s', (_name, patch) => {
        expect(hasSceneContent({ ...emptyScene(), ...patch })).toBe(true);
    });
});

describe('sceneFromMap', () => {
    it('takes the lamps and the ambient light of the map, so starting art does not put them out', () => {
        const lights = [{ x: 1, y: 2, radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0.7 }];

        const map = { cols: 4, rows: 4, lights, ambientLight: 'darkness' as const };

        const save = { name: 'M', map: { ...map, background: null, opacity: 1 }, walls: [], bars: [], expectedVersion: 1 };

        const out = composeArtSave({ save, scene: sceneFromMap(map) }).map;

        expect(out.lights).toEqual(lights);
        expect(out.ambientLight).toBe('darkness');
    });

    it('reads the lamps of a look when the map has none of its own', () => {
        const lamp = { x: 1, y: 2, radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0 };

        const scene = sceneFromMap({ cols: 4, rows: 4, look: { floor: 1, wall: 'stone', lights: [lamp] } });

        expect(scene.lights).toHaveLength(1);
    });
});
