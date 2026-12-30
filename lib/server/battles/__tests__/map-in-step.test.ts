import { describe, expect, it, vi } from 'vitest';

import { type Mutate, step, type Stored } from './support/map-world';
import { ally, foeAt } from './support/unseen-world';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { attackBodySchema } from '@/lib/schemas/battle/attack-body';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { completeMutation } from '@/lib/server/battles/mutations/complete/complete-mutation';
import { createMapBackgroundMutation } from '@/lib/server/battles/mutations/map-background/map-background-mutation';
import { mapDoorToggleMutation } from '@/lib/server/battles/mutations/map-door-toggle/map-door-toggle-mutation';
import { mapEdgeRemoveMutation } from '@/lib/server/battles/mutations/map-edge-remove/map-edge-remove-mutation';
import { mapFogMutation } from '@/lib/server/battles/mutations/map-fog/map-fog-mutation';
import { mapLightMutation } from '@/lib/server/battles/mutations/map-light/map-light-mutation';
import { mapLookMutation } from '@/lib/server/battles/mutations/map-look/map-look-mutation';
import { mapMotionMutation } from '@/lib/server/battles/mutations/map-motion/map-motion-mutation';
import { mapMoveColorMutation } from '@/lib/server/battles/mutations/map-move-color/map-move-color-mutation';
import { mapTerrainMutation } from '@/lib/server/battles/mutations/map-terrain/map-terrain-mutation';
import { mapUpdateMutation } from '@/lib/server/battles/mutations/map-update/map-update-mutation';
import { mapWallsMutation } from '@/lib/server/battles/mutations/map-walls/map-walls-mutation';
import { mapWeatherMutation } from '@/lib/server/battles/mutations/map-weather/map-weather-mutation';
import { mazeMutation } from '@/lib/server/battles/mutations/maze/maze-mutation';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { resetMutation } from '@/lib/server/battles/mutations/reset/reset-mutation';
import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { sensorMoveMutation } from '@/lib/server/battles/mutations/sensor-move/sensor-move-mutation';
import { zoneMoveMutation } from '@/lib/server/battles/mutations/zone-move/zone-move-mutation';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { mazeOf } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { diffParticipants } from '@/lib/utils/battle/store';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import type { ClientBattleDelta, MapWallsData } from '@/types/api';
import type {
    BattleMapConfig,
    BattleMapState,
    FogMode,
    MapLight,
} from '@/types/battle/grid';

const library = vi.hoisted(() => ({ getMap: vi.fn() }));

vi.mock('@/lib/server/battle-maps/library-service', () => library);
vi.mock('@/lib/server/battle-maps/campaign-limits', () => ({
    campaignMapMaxSide: async () => 200,
}));

/** Shut on the map, opened in the battle: the lamp and the foe behind it are seen through it */
const GATE = '5:0:e';

/** Destroyed in the battle: the lurker is seen through the gap */
const BREACH = '5:5:e';

const SHUT = '2:4:e';

const WALLS = [1, 2, 3, 4].map((y) => `5:${y}:e`).concat(BREACH, '9:3:e');

const lamp = (x: number, y: number): MapLight => ({
    x,
    y,
    radius: 4,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
});

const header = testMap(14, 6, {
    background: 'https://example.com/hall.webp',
    blocked: ['1:5', '12:2'],
    doors: { [GATE]: { open: false }, [SHUT]: { open: false } },
    lights: [lamp(8, 0)],
    startZones: {
        ally: [{ x: 0, y: 0, w: 2, h: 2 }],
        enemy: [{ x: 12, y: 4, w: 2, h: 2 }],
    },
    terrain: {
        '4:1': { kind: 'wall', blocksSight: true, segmentId: 's0' },
        '3:3': { kind: 'difficult', zoneId: 'mire' },
        '11:3': { kind: 'hazard' },
        '3:0': { kind: 'barrier', untilRound: 1 },
    },
    wallSegments: {
        s0: { ac: 1, hp: 1, maxHp: 1, cells: ['4:1'], mods: {} },
    },
    spellZones: {
        mire: {
            casterId: 'hero',
            spellId: 'mire',
            spellName: 'Mire',
            side: 'all',
            centre: { x: 3, y: 3 },
            offsets: [{ x: 0, y: 0 }],
            triggers: {},
            move: { feet: 60, by: 'free' },
        },
    },
    sensors: {
        eye: {
            casterId: 'hero',
            spellId: 'eye',
            spellName: 'Eye',
            kind: 'sight',
            eye: true,
            anchor: { cell: { x: 7, y: 3 } },
            radius: 1,
            untilRound: 9,
            move: { feet: 60, by: 'action' },
        },
    },
});

const {
    spellZones: _zones,
    sensors: _sensors,
    terrain: _terrain,
    ...bare
} = header;

const ps = [
    ally('hero', { x: 5, y: 0 }, 'u1'),
    ally('mate', { x: 3, y: 5 }, 'u2'),
    foeAt({ x: 8, y: 0 }),
    foeAt({ x: 8, y: 5 }, 'lurker'),
];

const stateOf = (
    mode: FogMode,
    over: Partial<BattleMapState> = {}
): BattleMapState => ({
    removedEdges: [BREACH],
    doors: { [GATE]: { open: true } },
    fog: {
        mode,
        visionRadius: 6,
        revealed: [0, 1, 2, 3, 4, 5].map((y) => [y, 0, 6]),
    },
    ...over,
});

const NEXT_VERSION = {
    walls: [...WALLS.filter((w) => w !== '5:2:e'), '4:4:e'],
    bars: ['10:1:e'],
};

const storedOf = (
    mode: FogMode,
    linked: boolean,
    map: BattleMapConfig = header
): Stored => ({
    map: linked ? map : { ...map, walls: WALLS, bars: ['2:1:e'] },
    state: stateOf(mode),
    ps,
    ...(linked && {
        library: [{ walls: WALLS, bars: ['2:1:e'] }, NEXT_VERSION],
    }),
});

const paint =
    (body: Partial<MapWallsData>): Mutate =>
    (ctx) =>
        mapWallsMutation(ctx, { kind: 'walls', add: [], remove: [], ...body });

/** Back to the time when the gate was shut and the wall whole */
const rollback: Mutate = (ctx) => {
    const rows = ctx.participants.map((p, orderIndex) =>
        splitParticipant(p, { orderIndex, isPending: false })
    );

    const state = buildSnapshotState(
        ctx.scene,
        rows,
        diffParticipants(rows, rows),
        ctx.meta.map && { ...ctx.meta.map, terrain: {} },
        {
            mapState: {
                removedEdges: [],
                doors: {},
                fog: ctx.meta.mapState?.fog,
            },
            mapRef: ctx.meta.mapRef,
            mapStateChanged: true,
        }
    );

    return createRollbackMutation(
        async () => [{ seq: 4, state }],
        async () => true
    )(ctx, { actionIndex: 4 });
};

interface Row {
    does: string;
    mutate: Mutate;
    by?: 'u1';
    /** The walls of a library map cannot be painted, the battle's own map has no newer version */
    only?: 'own' | 'linked';
    isReadAgain?: (mode: FogMode) => boolean;
}

const ROWS: Row[] = [
    {
        does: 'a wall in the open part',
        only: 'own',
        mutate: paint({ add: ['1:3:s'] }),
    },
    {
        does: 'a wall in the dark part',
        only: 'own',
        mutate: paint({ add: ['11:2:e'] }),
    },
    {
        does: 'a wall across the opened door',
        only: 'own',
        mutate: paint({ add: [GATE] }),
    },
    {
        does: 'the destroyed wall painted again',
        only: 'own',
        mutate: paint({ add: [BREACH] }),
    },
    {
        does: 'bars in place of a wall',
        only: 'own',
        mutate: paint({ kind: 'bars', add: ['5:2:e'] }),
    },
    {
        does: 'the rubber over a wall and a door',
        only: 'own',
        mutate: paint({ kind: 'both', remove: ['5:3:e', SHUT] }),
    },
    {
        does: 'another wall destroyed',
        mutate: (ctx) => mapEdgeRemoveMutation(ctx, { edges: ['5:3:e'] }),
    },
    {
        does: 'the destroyed wall restored',
        mutate: (ctx) =>
            mapEdgeRemoveMutation(ctx, { edges: [BREACH], restore: true }),
    },
    {
        does: 'the opened door destroyed',
        mutate: (ctx) => mapEdgeRemoveMutation(ctx, { edges: [GATE] }),
    },
    {
        does: 'the opened door shut and locked',
        mutate: (ctx) =>
            mapDoorToggleMutation(ctx, {
                edge: GATE,
                open: false,
                locked: true,
            }),
    },
    {
        does: 'the opened door shut by a hero',
        by: 'u1',
        mutate: (ctx) =>
            mapDoorToggleMutation(ctx, {
                edge: GATE,
                open: false,
                actorId: 'hero',
            }),
    },
    {
        does: 'another door opened',
        mutate: (ctx) => mapDoorToggleMutation(ctx, { edge: SHUT, open: true }),
    },
    {
        does: 'terrain painted on both sides of the walls',
        mutate: (ctx) =>
            mapTerrainMutation(ctx, {
                cells: ['2:2', '6:0', '10:4'],
                terrain: { kind: 'hazard' },
            }),
    },
    {
        does: 'terrain wiped',
        mutate: (ctx) =>
            mapTerrainMutation(ctx, { cells: ['11:3'], terrain: null }),
    },
    {
        does: 'a spell zone wiped',
        mutate: (ctx) =>
            mapTerrainMutation(ctx, {
                cells: ['3:3'],
                terrain: null,
                eraseZone: true,
            }),
    },
    {
        does: 'the darkness',
        mutate: (ctx) => mapLightMutation(ctx, { ambientLight: 'darkness' }),
    },
    {
        does: 'the lamps',
        mutate: (ctx) =>
            mapLookMutation(ctx, { lights: [lamp(8, 0), lamp(7, 5)] }),
    },
    {
        does: 'the weather',
        mutate: (ctx) => mapWeatherMutation(ctx, { weather: 'rain' }),
    },
    {
        does: 'the motion of the weather',
        mutate: (ctx) => mapMotionMutation(ctx, { motion: null }),
    },
    {
        does: 'the colour of the steps',
        mutate: (ctx) => mapMoveColorMutation(ctx, { moveColor: '#ff0000' }),
    },
    {
        does: 'the picture',
        mutate: (ctx) =>
            createMapBackgroundMutation('c1')(ctx, { background: null }),
    },
    {
        does: 'a stroke of the fog brush',
        mutate: (ctx) => mapFogMutation(ctx, { add: [[0, 6, 9]] }),
    },
    {
        does: 'the fog off',
        mutate: (ctx) => mapFogMutation(ctx, { mode: 'off' }),
        isReadAgain: (mode) => mode === 'reveal',
    },
    {
        does: 'a new version of the library map',
        only: 'linked',
        mutate: (ctx) => mapUpdateMutation(ctx, {}),
        isReadAgain: (mode) => mode === 'reveal',
    },
    {
        does: 'the start zones',
        mutate: ({ participants, pending, meta }) => {
            const { startZones: _starts, ...map } = meta.map ?? header;

            return { participants, pending, events: [], scene: { map } };
        },
    },
    {
        does: 'a piece of a wall beaten down',
        by: 'u1',
        mutate: (ctx) =>
            attackMutation(
                ctx,
                attackBodySchema.parse({
                    attackerId: 'hero',
                    attackId: 'c',
                    targetSegmentId: 's0',
                    d20Roll: 15,
                    damageRolls: [8],
                })
            ),
    },
    {
        does: 'a zone moved',
        by: 'u1',
        mutate: (ctx) =>
            zoneMoveMutation(ctx, { zoneId: 'mire', to: { x: 6, y: 3 } }),
    },
    {
        does: 'an eye moved',
        by: 'u1',
        mutate: (ctx) =>
            sensorMoveMutation(ctx, { sensorId: 'eye', to: { x: 9, y: 2 } }),
    },
    {
        does: 'a step through the opened door',
        by: 'u1',
        mutate: (ctx) =>
            moveMutation(ctx, { participantId: 'hero', to: { x: 6, y: 0 } }),
    },
    {
        does: 'the end of a turn',
        by: 'u1',
        mutate: (ctx) => nextTurnMutation(ctx),
    },
    { does: 'a rollback', mutate: rollback },
    {
        does: 'the end of the battle',
        mutate: (ctx) => completeMutation(ctx, {}),
    },
    {
        does: 'a reset',
        mutate: resetMutation,
        isReadAgain: () => true,
    },
];

describe.each<FogMode>(['reveal', 'vision', 'off'])('the fog "%s"', (mode) => {
    describe.each([
        { of: "the battle's own map", linked: false },
        { of: 'a library map', linked: true },
    ])('$of', ({ linked }) => {
        const rows = ROWS.filter(
            ({ only }) => !only || (only === 'linked') === linked
        );

        it.each(rows)('$does', async ({ mutate, by, isReadAgain }) => {
            library.getMap.mockImplementation(async (_id, version = 2) => ({
                version,
                campaignId: 'c1',
                cols: header.cols,
                rows: header.rows,
                map: {
                    ...header,
                    blocked: version === 2 ? ['12:3'] : header.blocked,
                },
                ...NEXT_VERSION,
            }));

            const sent = await step(storedOf(mode, linked), mutate, by);

            sent.expectInStep(isReadAgain?.(mode));
        });
    });

    it('a wall and a lit hall without zones and eyes', async () => {
        for (const ambientLight of ['bright', 'darkness'] as const) {
            const sent = await step(
                storedOf(mode, false, { ...bare, ambientLight }),
                paint({ add: ['11:2:e'] })
            );

            sent.expectInStep();
        }
    });
});

it('a wall drawn under the fog tells the players nothing of the door they opened', async () => {
    const { frame, dm } = await step(
        storedOf('reveal', false),
        paint({ add: ['11:2:e'] })
    );

    const { scene } = frame as ClientBattleDelta;

    expect(Object.keys(scene).sort()).toEqual([
        'pendingChoice',
        'round',
        'startedAt',
        'status',
        'turnIndex',
    ]);
    expect((dm as ClientBattleDelta).scene).toMatchObject({
        walls: { add: ['11:2:e'], remove: [] },
    });
});

describe('a maze', () => {
    const state = {
        removedEdges: [],
        doors: { '3:1:e': { open: true } },
    };

    const maze = testMap(14, 6, {
        doors: { '3:1:e': { open: false } },
        maze: mazeOf({ exit: { x: 13, y: 5 }, walls: ['1:1:e', '4:4:e'] }),
    });

    it.each<[string, Parameters<typeof mazeMutation>[1]]>([
        ['walls', { op: 'walls', add: ['2:2:e'], remove: ['1:1:e'] }],
        ['the exit', { op: 'exit', cell: { x: 6, y: 1 } }],
        ['the dark', { op: 'dark', on: true }],
        ['a patch of fog', { op: 'fog', cells: ['5:5'], on: true }],
    ])('%s', async (_does, body) => {
        const sent = await step({ map: maze, state, ps }, (ctx) =>
            mazeMutation(ctx, body)
        );

        sent.expectInStep();
    });
});
