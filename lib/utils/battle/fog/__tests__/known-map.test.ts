import { describe, expect, it } from 'vitest';

import { knownMap } from '../known-map';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { moveSearch, playableBounds } from '@/lib/utils/battle/grid';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleMapConfig } from '@/types/battle/grid';

const base: BattleMapConfig = {
    cols: 12,
    rows: 12,
    background: null,
    opacity: 0.3,
};

const rect = (x0: number, x1: number, y0 = 0, y1 = 11) =>
    new Set(
        Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, (_, i) => {
            const cols = x1 - x0 + 1;

            return `${x0 + (i % cols)}:${y0 + Math.floor(i / cols)}`;
        })
    );

// a wall down column 8 with an opening in row 6
const wall = [...rect(8, 8)].filter((key) => key !== '8:6');

const open = rect(0, 5);

describe('knownMap', () => {
    it('a wall further than the open cells and their rim is not there', () => {
        const map = { ...base, blocked: ['3:3', '6:2', '7:2', ...wall] };

        expect(knownMap(map, { cells: open, rim: true }).blocked).toEqual([
            '3:3',
            '6:2',
        ]);
        expect(knownMap(map, { cells: open, rim: false }).blocked).toEqual([
            '3:3',
        ]);
    });

    it('sight, difficult ground, walls of terrain and what lies on the floor go the same way', () => {
        const known = knownMap(
            {
                ...base,
                sightBlocked: ['2:2', '9:9'],
                terrain: {
                    '1:1': { kind: 'difficult' },
                    '6:1': { kind: 'difficult' },
                    '6:3': { kind: 'wall' },
                    '9:1': { kind: 'wall' },
                    '9:2': { kind: 'feature', obscured: true },
                },
            },
            { cells: open, rim: true }
        );

        expect(known.sightBlocked).toEqual(['2:2']);
        expect(Object.keys(known.terrain ?? {})).toEqual(['1:1', '6:3']);
    });

    it('a wall, bars and a door are known from either side of the edge', () => {
        const known = knownMap(
            {
                ...base,
                walls: ['2:2:e', '5:2:e', '6:2:e'],
                bars: ['5:3:e', '8:3:s'],
                doors: { '5:4:e': { open: false }, '9:4:e': { open: true } },
            },
            { cells: open, rim: true }
        );

        expect(known.walls).toEqual(['2:2:e', '5:2:e']);
        expect(known.bars).toEqual(['5:3:e']);
        expect(known.doors).toEqual({ '5:4:e': { open: false } });
    });

    it('works on hexes', () => {
        const known = knownMap(
            { ...base, gridType: 'hex', walls: ['2:2:n', '9:9:se'] },
            { cells: open, rim: true }
        );

        expect(known.walls).toEqual(['2:2:n']);
    });

    it('a map with nothing hidden, and each untouched part of a map, stays the same object', () => {
        const map = { ...base, blocked: ['1:1'], walls: ['2:2:e', '9:9:e'] };

        const known = knownMap(map, { cells: open, rim: true });

        expect(known.blocked).toBe(map.blocked);
        expect(knownMap(map, { cells: rect(0, 11), rim: false })).toBe(map);
    });

    it('the void around the field stays, so a phone fits the same rectangle', () => {
        const map = {
            ...base,
            blocked: [...rect(0, 11, 0, 1), ...rect(10, 11, 2, 11), ...wall],
        };

        const known = knownMap(map, { cells: rect(0, 5, 2, 11), rim: true });

        expect(playableBounds(known)).toEqual(playableBounds(map));
        expect(known.blocked).not.toContain('8:4');
    });

    it('keeps the cells of the named zones', () => {
        const map: BattleMapConfig = {
            ...base,
            terrain: {
                '9:1': { kind: 'difficult', zoneId: 'web' },
                '9:2': { kind: 'difficult', zoneId: 'mud' },
            },
        };

        const known = knownMap(map, {
            cells: open,
            rim: true,
            keepZones: new Set(['web']),
        });

        expect(Object.keys(known.terrain ?? {})).toEqual(['9:1']);
    });

    it('the steps offered under the fog do not go round a wall nobody has seen', () => {
        const hero = createMockParticipant();

        hero.battleData.position = { x: 5, y: 3 };
        hero.battleData.movementUsed = 0;
        hero.combatStats.speed = 30;

        const stepsOn = (map: BattleMapConfig) => [
            ...moveSearch(map, [hero], hero, { rules: DEFAULT_RULES }).cost.keys(),
        ].sort();

        const walled = { ...base, blocked: wall };

        expect(stepsOn(walled)).not.toEqual(stepsOn(base));
        expect(
            stepsOn(knownMap(walled, { cells: open, rim: true }))
        ).toEqual(stepsOn(base));
    });
});
