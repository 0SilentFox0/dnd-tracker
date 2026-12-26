import { describe, expect, it } from 'vitest';

import { WALL_MATERIALS } from '@/lib/constants/map-art/materials';
import { mazeActionSchema, mazeSchema } from '@/lib/schemas/battle/battles';
import { battleMapSchema } from '@/lib/schemas/maps/battle-map-config';
import { paintCells } from '@/lib/utils/battle/look/paint';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { encodeTileChunk } from '@/lib/utils/battle/tiles/rle';

const valid = {
    ...emptyMaze('hard'),
    walls: ['1:1:e', '2:3:s'],
    exit: { x: 5, y: 5 },
    teleports: [
        [
            { x: 0, y: 0 },
            { x: 9, y: 9 },
        ],
    ],
    fog: ['1:1'],
    marks: { '2:2': { symbol: 'star', color: '#aabbcc', by: 'p1' } },
    moved: true,
};

describe('mazeSchema', () => {
    it('accepts a valid maze and the empty one', () => {
        expect(mazeSchema.safeParse(valid).success).toBe(true);
        expect(mazeSchema.safeParse(emptyMaze()).success).toBe(true);
    });

    it('rejects a bad edge key', () => {
        expect(mazeSchema.safeParse({ ...valid, walls: ['1:1'] }).success).toBe(
            false
        );
        expect(
            mazeSchema.safeParse({ ...valid, walls: ['1:1:n'] }).success
        ).toBe(false);
    });

    it('rejects a bad mark colour or symbol', () => {
        const mark = (m: object) => ({
            ...valid,
            marks: { '2:2': { ...valid.marks['2:2'], ...m } },
        });

        expect(mazeSchema.safeParse(mark({ color: '#GGGGGG' })).success).toBe(
            false
        );
        expect(mazeSchema.safeParse(mark({ color: 'red' })).success).toBe(
            false
        );
        expect(mazeSchema.safeParse(mark({ symbol: 'heart' })).success).toBe(
            false
        );
        expect(mazeSchema.safeParse(mark({ by: 'x'.repeat(65) })).success).toBe(
            false
        );
    });

    it('rejects over-limit collections', () => {
        expect(
            mazeSchema.safeParse({ ...valid, walls: Array(7201).fill('1:1:e') })
                .success
        ).toBe(false);
        expect(
            mazeSchema.safeParse({ ...valid, fog: Array(3601).fill('1:1') })
                .success
        ).toBe(false);
        expect(
            mazeSchema.safeParse({
                ...valid,
                teleports: Array(21).fill(valid.teleports[0]),
            }).success
        ).toBe(false);

        const marks = Object.fromEntries(
            Array.from({ length: 3601 }, (_, i) => [
                `${i}:0`,
                valid.marks['2:2'],
            ])
        );

        expect(mazeSchema.safeParse({ ...valid, marks }).success).toBe(false);
    });
});

describe('battleMapSchema.maze', () => {
    const map = { cols: 10, rows: 10, background: null, opacity: 0.35 };

    it('is optional and nullable', () => {
        expect(battleMapSchema.safeParse(map).success).toBe(true);
        expect(battleMapSchema.safeParse({ ...map, maze: null }).success).toBe(
            true
        );
        expect(battleMapSchema.safeParse({ ...map, maze: valid }).success).toBe(
            true
        );
        expect(
            battleMapSchema.safeParse({
                ...map,
                maze: { ...valid, walls: ['x'] },
            }).success
        ).toBe(false);
    });
});

describe('mazeActionSchema illusion', () => {
    const disguise = { name: 'Wolf' };

    const pair = (over: object = {}) => ({
        a: 'p1',
        b: 'p2',
        aSees: disguise,
        bSees: disguise,
        ...over,
    });

    const parse = (pairs: unknown[]) =>
        mazeActionSchema.safeParse({ op: 'illusion', pairs }).success;

    it('accepts a valid pair and the empty reset', () => {
        expect(parse([pair()])).toBe(true);
        expect(parse([])).toBe(true);
    });

    it('rejects invalid disguises and repeated heroes within one pair', () => {
        expect(parse([pair({ aSees: { name: '' } })])).toBe(false);
        expect(parse([pair({ bSees: { name: '   ' } })])).toBe(false);
        expect(parse([pair({ b: 'p1' })])).toBe(false);
        expect(parse([pair(), pair({ a: 'p3', b: 'p1' })])).toBe(true);
        expect(
            parse(
                Array.from({ length: 2 }, (_, i) =>
                    pair({ a: `a${i}`, b: `b${i}` })
                )
            )
        ).toBe(true);
        expect(parse([pair({ a: 'a', b: 'b' })])).toBe(true);
    });

    it('accepts overlapping multi-hero groups and rejects duplicate heroes within a group', () => {
        const group = (ids: string[]) => ({
            heroes: ids.map((id) => ({ id, disguise })),
        });

        expect(
            mazeActionSchema.safeParse({
                op: 'illusion',
                groups: [
                    group(['A', 'B', 'C']),
                    group(['A', 'D']),
                    group(['C', 'D']),
                ],
            }).success
        ).toBe(true);
        expect(
            mazeActionSchema.safeParse({
                op: 'illusion',
                groups: [group(['A', 'A'])],
            }).success
        ).toBe(false);
    });

    it('mazeSchema accepts illusionSwap', () => {
        expect(
            mazeSchema.safeParse({
                ...emptyMaze(),
                illusionSwap: {
                    groups: [
                        {
                            heroes: [
                                { id: 'A', disguise },
                                { id: 'B', disguise },
                                { id: 'C', disguise },
                            ],
                        },
                    ],
                },
            }).success
        ).toBe(true);
    });
});

describe('look survives a save/load of the battle map', () => {
    it('zones, lights and ambientLight come back from a JSON round trip unchanged', () => {
        const look = {
            floor: 1,
            wall: WALL_MATERIALS[0].id,
            zones: [{ rect: { x: 0, y: 0, w: 2, h: 2 }, floor: 1 }],
            lights: [
                {
                    x: 1,
                    y: 1,
                    radius: 5,
                    color: '#ffb347',
                    intensity: 0.9,
                    flicker: 0.7,
                },
            ],
        };

        const map = {
            cols: 10,
            rows: 10,
            background: null,
            opacity: 0.3,
            ambientLight: 'darkness',
            maze: { ...emptyMaze(), look },
        };

        const loaded = battleMapSchema.parse(
            JSON.parse(JSON.stringify(battleMapSchema.parse(map)))
        );

        expect(loaded.maze?.look).toEqual(look);
        expect(loaded.ambientLight).toBe('darkness');
    });

    it('paint survives the round trip', () => {
        const look = {
            floor: 1,
            wall: WALL_MATERIALS[0].id,
            paint: paintCells({ floor: 1, wall: WALL_MATERIALS[0].id }, [{ x: 2, y: 2 }], 1, {
                cols: 10,
                rows: 10,
            }).paint,
        };

        const map = { cols: 10, rows: 10, background: null, opacity: 0.3, maze: { ...emptyMaze(), look } };

        const loaded = battleMapSchema.parse(JSON.parse(JSON.stringify(battleMapSchema.parse(map))));

        expect(loaded.maze?.look?.paint).toEqual(look.paint);
    });

    it('rejects undecodable paint and unknown floor codes', () => {
        const wall = WALL_MATERIALS[0].id;

        const bad = new Uint16Array(256).fill(65000);

        for (const chunk of ['r1:!!!', encodeTileChunk(bad)]) {
            const look = { floor: 1, wall, paint: { '0:0': chunk } };

            expect(
                mazeSchema.safeParse({ ...emptyMaze(), look }).success
            ).toBe(false);
        }
    });
});
