import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { mazeActionSchema, mazeSchema } from '@/lib/schemas/battle/battles';
import { mazeMutation } from '@/lib/server/battles/mutations/maze/maze-mutation';
import { paintCells } from '@/lib/utils/battle/look/paint';
import {
    at,
    expectRejected,
    mazeMap,
    withMap,
} from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { shapeOutside } from '@/lib/utils/battle/modes/maze/generation/shape';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import type { BattleMapConfig, MapLook } from '@/types/battle/grid';

const ctx = (over: Parameters<typeof mazeMap>[0] = {}, cols = 8) =>
    withMap(
        context({
            participants: [at(hero, { x: 0, y: 2 }), at(goblin, { x: 3, y: 3 })],
            isDM: true,
        }),
        mazeMap({ exit: { x: cols - 1, y: 0 }, ...over }, cols)
    );

const look: MapLook = {
    floor: DEFAULT_ART.floor,
    wall: 'brick',
    zones: [{ rect: { x: 1, y: 1, w: 2, h: 2 }, floor: DEFAULT_ART.floor }],
};

describe('maze look op', () => {
    it('writes look into the maze and nothing else, without events', () => {
        const out = mazeMutation(ctx(), { op: 'look', look });

        expect(out.scene?.map?.maze?.look).toEqual(look);
        expect(out.events).toEqual([]);
    });

    it('null resets look and drops the key', () => {
        const out = mazeMutation(ctx({ look }), { op: 'look', look: null });

        expect(out.scene?.map?.maze).not.toHaveProperty('look');
    });

    it('rejects a zone that leaves the map', () => {
        expectRejected(
            () =>
                mazeMutation(ctx(), {
                    op: 'look',
                    look: {
                        ...look,
                        zones: [{ rect: { x: 7, y: 7, w: 2, h: 1 }, floor: look.floor }],
                    },
                }),
            MAZE_TEXTS.zoneOutside
        );
    });

    it('schema: unknown floor code, unknown wall id and too many zones are rejected', () => {
        const parse = (l: unknown) =>
            mazeActionSchema.safeParse({ op: 'look', look: l }).success;

        expect(parse(look)).toBe(true);
        expect(parse({ ...look, floor: 999999 })).toBe(false);
        expect(parse({ ...look, wall: 'nope' })).toBe(false);
        expect(
            parse({
                ...look,
                zones: Array.from({ length: 13 }, () => (look.zones ?? [])[0]),
            })
        ).toBe(false);
    });

    it('mazeSchema keeps shape and look', () => {
        const parsed = mazeSchema.parse({
            ...mazeMap().maze,
            shape: 'circle',
            look,
        });

        expect(parsed.shape).toBe('circle');
        expect(parsed.look).toEqual(look);
    });
});

describe('maze generate with shape', () => {
    const body = {
        op: 'generate',
        difficulty: 'medium',
        teleportPairs: 0,
        fogPatches: 0,
        exit: null,
    } as const;

    it('puts cells outside the shape into map.blocked and keeps look', () => {
        const out = mazeMutation(ctx({ look }, 12), { ...body, shape: 'circle' });

        const map = out.scene?.map;

        expect(map?.maze?.shape).toBe('circle');
        expect(map?.maze?.look).toEqual(look);
        expect([...(map?.blocked ?? [])].sort()).toEqual(
            shapeOutside('circle', 12, 12).sort()
        );
    });

    it('switching back to square clears the shape blocked cells but keeps others', () => {
        const round = mazeMutation(ctx({}, 12), { ...body, shape: 'circle' });

        const roundMap = round.scene!.map!;

        const next = mazeMutation(
            withMap(ctx({}, 12), { ...roundMap, blocked: [...roundMap.blocked ?? [], '5:5'] }),
            { ...body, shape: 'square' }
        );

        expect(next.scene?.map?.blocked).toEqual(['5:5']);
        expect(next.scene?.map?.maze).not.toHaveProperty('shape');
    });

    it('stores lights and rejects one outside the map', () => {
        const light = {
            x: 1,
            y: 1,
            radius: 4,
            color: '#ffb347',
            intensity: 0.9,
            flicker: 0.5,
        };

        const out = mazeMutation(ctx(), { op: 'look', look: { ...look, lights: [light] } });

        expect(out.scene?.map?.maze?.look?.lights).toEqual([light]);

        expectRejected(() =>
            mazeMutation(ctx(), {
                op: 'look',
                look: { ...look, lights: [{ ...light, x: 40 }] },
            })
        );
    });

    it('schema bounds light radius and colour', () => {
        const bad = { ...look, lights: [{ x: 0, y: 0, radius: 99, color: 'red', intensity: 1, flicker: 0 }] };

        expect(mazeActionSchema.safeParse({ op: 'look', look: bad }).success).toBe(false);
    });
});

describe('maze look paint', () => {
    const floor = look.floor;

    const painted = (cells: { x: number; y: number }[], cols = 8) =>
        paintCells({ floor, wall: 'brick' }, cells, floor, { cols, rows: cols });

    it('stores paint and keeps legacy zones', () => {
        const withPaint = { ...painted([{ x: 1, y: 1 }]), zones: look.zones };

        const out = mazeMutation(ctx(), { op: 'look', look: withPaint });

        expect(out.scene?.map?.maze?.look).toEqual(withPaint);
    });

    it('rejects broken base64, unknown code and a chunk outside the map', () => {
        const ok = painted([{ x: 1, y: 1 }]);

        const send = (paint: Record<string, string>) =>
            mazeMutation(ctx(), { op: 'look', look: { floor, wall: 'brick', paint } });

        expectRejected(() => send({ '0:0': 'r1:!!!!' }), MAZE_TEXTS.zoneOutside);
        expectRejected(
            () => send({ '0:0': paintCells({ floor, wall: 'brick' }, [{ x: 0, y: 0 }], 65535, { cols: 8, rows: 8 }).paint!['0:0'] }),
            MAZE_TEXTS.zoneOutside
        );
        expectRejected(() => send({ '3:3': ok.paint!['0:0'] }), MAZE_TEXTS.zoneOutside);
        expectRejected(
            () => send({ '0:0': painted([{ x: 12, y: 1 }], 16).paint!['0:0'] }),
            MAZE_TEXTS.zoneOutside
        );
    });

    it('schema rejects more than 9 chunks', () => {
        const chunk = painted([{ x: 1, y: 1 }]).paint!['0:0'];

        const paint = Object.fromEntries(
            Array.from({ length: 10 }, (_, i) => [`${i}:0`, chunk])
        );

        expect(
            mazeActionSchema.safeParse({ op: 'look', look: { floor, wall: 'brick', paint } }).success
        ).toBe(false);
    });
});
