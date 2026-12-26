import { describe, expect, it } from 'vitest';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { BATTLE_TERRAIN_MAX_SIDE } from '@/lib/constants/terrain/battle-size';
import { moveSchema } from '@/lib/schemas/battle/battles';
import { startZonesSchema } from '@/lib/schemas/battle/starts';
import { battleMapObject } from '@/lib/schemas/maps/battle-map-config';
import { battleMapSaveSchema } from '@/lib/schemas/maps/battle-maps';

const cellsOf = (cols: number, rows: number) =>
    Array.from({ length: cols * rows }, (_, i) => `${i % cols}:${Math.floor(i / cols)}`);

const terrainOf = (cells: string[]) =>
    Object.fromEntries(cells.map((key) => [key, { kind: 'difficult', origin: 'art', difficult: true }]));

const lamp = (x: number, y: number) => ({ x, y, radius: 4, color: '#ffb347', intensity: 0.8, flicker: 0 });

const save = (cols: number, rows: number, over: Record<string, unknown> = {}) => ({
    name: 'Marsh',
    map: { cols, rows, background: null, opacity: 1, ...over },
    expectedVersion: 1,
});

const messages = (body: unknown) => battleMapSaveSchema.safeParse(body).error?.issues.map((i) => i.message) ?? [];

describe('a library map holds what its size can hold', () => {
    it.each([
        [60, 40],
        [100, 100],
        [BATTLE_TERRAIN_MAX_SIDE, BATTLE_TERRAIN_MAX_SIDE],
    ])('%ix%i with a rule in every cell', (cols, rows) => {
        const cells = cellsOf(cols, rows);

        const body = save(cols, rows, { terrain: terrainOf(cells), blocked: cells, sightBlocked: cells });

        expect(messages(body)).toEqual([]);
    });

    it('past the largest painted map the refusal says what is over', () => {
        const cells = cellsOf(BATTLE_TERRAIN_MAX_SIDE + 1, BATTLE_TERRAIN_MAX_SIDE);

        for (const over of [{ terrain: terrainOf(cells) }, { blocked: cells }, { sightBlocked: cells }])
            expect(messages(save(200, 200, over))).toEqual(['battleSetup.validation.tooManyTerrainCells']);
    });

    it('a map kept in the battle itself keeps its own limit', () => {
        const cells = cellsOf(MAP_LIMITS.photoMaxSide, MAP_LIMITS.photoMaxSide + 1);

        expect(battleMapObject.shape.blocked.safeParse(cells).success).toBe(false);
        expect(battleMapObject.shape.blocked.safeParse(cells.slice(0, 3600)).success).toBe(true);
    });

    it('lamps reach the far corner, as many as an art scene holds', () => {
        const lights = Array.from({ length: 64 }, (_, i) => lamp(127 - i, 127));

        expect(messages(save(128, 128, { lights }))).toEqual([]);
        expect(messages(save(100, 100, { lights: [lamp(100, 5)] }))).not.toEqual([]);
    });
});

describe('a battle on a large map', () => {
    it('a token can be sent to any cell and a start zone can be anywhere', () => {
        const last = MAP_LIMITS.tileMaxSide - 1;

        expect(moveSchema.safeParse({ participantId: 'p', to: { x: last, y: last } }).success).toBe(true);
        expect(moveSchema.safeParse({ participantId: 'p', to: { x: last + 1, y: 0 } }).success).toBe(false);
        expect(startZonesSchema.safeParse({ ally: [{ x: 90, y: 2, w: 100, h: 8 }], enemy: [] }).success).toBe(true);
    });
});
