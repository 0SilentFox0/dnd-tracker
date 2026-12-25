import { describe, expect, it } from 'vitest';

import { openedMap } from '../opened-map';

import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

const lamp = (x: number): MapLight => ({
    x,
    y: 1,
    radius: 3,
    color: '#fff',
    intensity: 1,
    flicker: 0,
});

const base: BattleMapConfig = {
    cols: 12,
    rows: 3,
    background: null,
    opacity: 1,
};

const open = new Set(
    [0, 1, 2, 3].flatMap((x) => [0, 1, 2].map((y) => `${x}:${y}`))
);

const lampsOf = (map: BattleMapConfig) =>
    openedMap(map, open, new Set()).lights?.map(({ x }) => x);

describe('openedMap', () => {
    it('a lamp is known when its light falls on an open cell', () => {
        const lights = [lamp(2), lamp(6), lamp(7)];

        expect(lampsOf({ ...base, lights })).toEqual([2, 6]);

        const walls = [0, 1, 2].map((y) => `4:${y}:e`);

        expect(lampsOf({ ...base, lights, walls })).toEqual([2]);
    });

    it('the lamps of the look go to the map, so the look stays the same from stroke to stroke', () => {
        const look = { floor: 1, wall: 'stone' };

        const map = { ...base, look: { ...look, lights: [lamp(2), lamp(9)] } };

        expect(openedMap(map, open, new Set())).toMatchObject({
            look,
            lights: [lamp(2)],
        });
        expect(openedMap(map, open, new Set()).look).toEqual(look);
    });

    it('a zone with no cell in sight goes, a zone of the players stays', () => {
        const zone = (x: number) => ({
            casterId: 'c',
            spellId: 's',
            spellName: 'Web',
            side: 'all' as const,
            centre: { x, y: 1 },
            triggers: {},
        });

        const map: BattleMapConfig = {
            ...base,
            terrain: {
                '9:1': { kind: 'difficult', zoneId: 'far' },
                '10:1': { kind: 'difficult', zoneId: 'own' },
            },
            spellZones: { far: zone(9), own: zone(10) },
        };

        const known = openedMap(map, open, new Set(['own']));

        expect(Object.keys(known.spellZones ?? {})).toEqual(['own']);
        expect(Object.keys(known.terrain ?? {})).toEqual(['10:1']);
    });

    it('a map with nothing hidden stays the same object', () => {
        const map = { ...base, walls: ['1:1:e'] };

        expect(openedMap(map, open, new Set())).toBe(map);
    });
});
