import { describe, expect, it } from 'vitest';

import { mergeMapDelta } from '@/lib/utils/battle/client/apply-delta';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { mapChange } from '@/lib/utils/battle/pipeline/map-change';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleMapConfig, MapLight } from '@/types/battle/grid';

const base: BattleMapConfig = {
    cols: 8,
    rows: 8,
    background: null,
    opacity: 1,
};

const lamp = (x: number): MapLight => ({
    x,
    y: 0,
    radius: 2,
    color: '#fff',
    intensity: 1,
    flicker: 0,
});

/** A value of every field of a map: a field the list lacks does not compile */
const CHANGED: Record<keyof BattleMapConfig, unknown> = {
    gridType: 'hex',
    biome: 'cave',
    cols: 9,
    rows: 9,
    background: 'a.png',
    source: { url: 'u', attribution: 'a', license: 'CC-BY-SA-4.0' },
    opacity: 0.5,
    startZones: { ally: [], enemy: [] },
    drawnStartZones: { ally: [], enemy: [] },
    blocked: ['1:1'],
    sightBlocked: ['1:1'],
    terrain: { '1:1': { kind: 'difficult' } },
    spellZones: { z: {} },
    sensors: { s: {} },
    wallSegments: { w: {} },
    backgroundCols: 2,
    backgroundRows: 2,
    artBaked: true,
    terrainBaked: true,
    terrainAnimUrl: 'b.png',
    plainGrid: true,
    gridOffset: { x: 1, y: 1 },
    maze: emptyMaze(),
    look: {},
    lights: [lamp(1)],
    walls: ['1:1:e'],
    bars: ['1:1:e'],
    doors: { '1:1:e': { open: true } },
    weather: 'rain',
    ambientLight: 'darkness',
    motion: {},
    moveColor: '#000',
};

const told = (before: BattleMapConfig, after: BattleMapConfig) =>
    mapChange(before, after) as ClientBattleDelta['scene'];

describe('mapChange', () => {
    it.each(Object.entries(CHANGED))('tells a change of %s', (key, value) => {
        const after = { ...base, [key]: value } as BattleMapConfig;

        expect(Object.keys(told(base, after))).not.toEqual([]);
    });

    it.each<[string, MapLight[], MapLight[]]>([
        ['one lit', [lamp(1), lamp(5)], [lamp(1), lamp(3), lamp(5)]],
        ['one out', [lamp(1), lamp(3), lamp(5)], [lamp(1), lamp(5)]],
        ['one replaced', [lamp(1), lamp(3)], [lamp(1), lamp(4)]],
        ['their order', [lamp(5), lamp(1)], [lamp(1), lamp(5)]],
        ['one of two alike', [lamp(1), lamp(1)], [lamp(1)]],
        ['the first', [], [lamp(1)]],
        ['the last', [lamp(1)], []],
    ])('lamps, %s: the client gets the same list', (_name, was, now) => {
        const before = { ...base, lights: was };

        const merged = mergeMapDelta(
            before,
            told(before, { ...base, lights: now })
        );

        expect((merged as BattleMapConfig).lights ?? []).toEqual(now);
    });
});
