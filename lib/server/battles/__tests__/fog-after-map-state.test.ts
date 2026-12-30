import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { mapDoorToggleMutation } from '@/lib/server/battles/mutations/map-door-toggle/map-door-toggle-mutation';
import { mapEdgeRemoveMutation } from '@/lib/server/battles/mutations/map-edge-remove/map-edge-remove-mutation';
import { mapFogMutation } from '@/lib/server/battles/mutations/map-fog/map-fog-mutation';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { attackSegment } from '@/lib/utils/battle/grid/obstacles/wall-segments';
import { composeEffectiveMap } from '@/lib/utils/battle/map-storage/effective-map';
import {
    type BattleMutationContext,
    type MutationResult,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { diffParticipants, type LoadedBattle } from '@/lib/utils/battle/store';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ClientBattleDelta, MapFogData } from '@/types/api';
import type { BattleMapConfig, BattleMapState } from '@/types/battle/grid';

const GAP = '5:2:e';

const FOE_AT = { x: 8, y: 2 };

const WALLS = [0, 1, 3, 4].map((y) => `5:${y}:e`);

const FOG = { mode: 'vision' as const, revealed: [], visionRadius: 6 };

const hero = placed('hero', {
    side: ParticipantSide.ALLY,
    at: { x: 3, y: 2 },
});

const foe = placed('foe', { side: ParticipantSide.ENEMY, at: FOE_AT });

foe.basicInfo = { ...foe.basicInfo, controlledBy: CONTROLLED_BY_DM };

interface Stored {
    walls?: string[];
    bars?: string[];
    doors?: BattleMapConfig['doors'];
    extra?: Partial<BattleMapConfig>;
    state?: Partial<BattleMapState>;
}

/** `meta` of a loaded battle: `map` composed from the stored layers, its base edges in `mapBase`. */
function loadedMap(
    stored: Stored,
    linked: boolean
): Pick<LoadedBattle['meta'], 'map' | 'mapRef' | 'mapState' | 'mapBase'> {
    const { walls = WALLS, bars, doors, extra, state } = stored;

    const mapState: BattleMapState = {
        removedEdges: [],
        doors: {},
        fog: FOG,
        ...state,
    };

    const header = testMap(12, 5, { ...extra, ...(doors && { doors }) });

    const edges = { walls, ...(bars && { bars }) };

    // library arrays are shared between requests
    if (linked) Object.freeze(walls);

    return linked
        ? {
              map: composeEffectiveMap(header, mapState, {
                  walls,
                  bars: bars ?? [],
              }),
              mapRef: { mapId: 'm1', version: 3 },
              mapState,
              mapBase: { walls, bars: bars ?? [] },
          }
        : {
              map: composeEffectiveMap({ ...header, ...edges }, mapState),
              mapRef: null,
              mapState,
              mapBase: edges,
          };
}

type Mutate = (
    ctx: BattleMutationContext
) => MutationResult | Promise<MutationResult>;

async function runOn(
    maps: ReturnType<typeof loadedMap>,
    mutate: Mutate,
    isDM = true
) {
    const store = memoryPipeline({
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: BattleStatus.ACTIVE,
            round: 1,
            turnIndex: 0,
            version: 1,
            eventSeq: 4,
            pendingChoice: null,
            startedAt: new Date(),
            completedAt: null,
        },
        meta: {
            name: 'B',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: DEFAULT_RULES,
            critChoiceByDm: false,
            createdAt: new Date(),
            ...maps,
        },
        participants: [hero, foe],
        pending: [],
        isDM,
    });

    const outcome = await runGuardedBattleOperationCore(
        'dm',
        {},
        undefined,
        {
            params: { id: 'c1', battleId: 'b1' },
            access: 'member',
            mutate,
        },
        {
            ...store.deps,
            // a map change writes no participant row, only the fog can add the enemy to the delta
            saveBattle: async (before, outcome) => ({
                ...(await store.deps.saveBattle(before, outcome)),
                upserted: [],
                fullIds: [],
            }),
        }
    );

    return { published: store.published, outcome };
}

async function foeAfter(maps: ReturnType<typeof loadedMap>, mutate: Mutate) {
    const { published } = await runOn(maps, mutate);

    const { upserted, patched } = published[0].payload as ClientBattleDelta;

    expect(upserted).toEqual([]);

    const sent = patched?.find((p) => p.id === 'foe');

    if (!sent) return 'not sent';

    return sent.unplaced ? 'hidden' : { position: sent.battleData?.position };
}

const SHOWN = { position: FOE_AT };

const HIDDEN = 'hidden';

const toggle = (open: boolean) => (ctx: BattleMutationContext) =>
    mapDoorToggleMutation(ctx, { edge: GAP, open });

const edges = (restore: boolean) => (ctx: BattleMutationContext) =>
    mapEdgeRemoveMutation(ctx, { edges: [GAP], restore });

describe.each([
    { name: 'own map', linked: false },
    { name: 'library map', linked: true },
])('public delta after a map state change: $name', ({ linked }) => {
    const after = (stored: Stored, mutate: Mutate) =>
        foeAfter(loadedMap(stored, linked), mutate);

    const closed = { [GAP]: { open: false } };

    const open = { [GAP]: { open: true } };

    it('an opened door shows the enemy behind it', async () => {
        expect(await after({ doors: closed }, toggle(true))).toEqual(SHOWN);
    });

    it('a door closed back to its stored state hides the enemy', async () => {
        expect(
            await after(
                { doors: closed, state: { doors: open } },
                toggle(false)
            )
        ).toEqual(HIDDEN);
    });

    it('a door stored open and closed in the battle hides the enemy', async () => {
        expect(await after({ doors: open }, toggle(false))).toEqual(HIDDEN);
    });

    it('a removed wall shows the enemy', async () => {
        expect(await after({ walls: [...WALLS, GAP] }, edges(false))).toEqual(
            SHOWN
        );
    });

    it('a restored wall hides the enemy', async () => {
        expect(
            await after(
                { walls: [...WALLS, GAP], state: { removedEdges: [GAP] } },
                edges(true)
            )
        ).toEqual(HIDDEN);
    });

    it('a restored closed door hides the enemy', async () => {
        expect(
            await after(
                { doors: closed, state: { removedEdges: [GAP] } },
                edges(true)
            )
        ).toEqual(HIDDEN);
    });

    it('restored bars do not hide the enemy', async () => {
        expect(
            await after(
                { bars: [GAP], state: { removedEdges: [GAP] } },
                edges(true)
            )
        ).toBe('not sent');
    });

    it('an edge that stays removed does not come back with another change', async () => {
        expect(
            await after(
                {
                    walls: [...WALLS, GAP],
                    doors: { '0:0:e': { open: false } },
                    state: { removedEdges: [GAP] },
                },
                (ctx) =>
                    mapDoorToggleMutation(ctx, { edge: '0:0:e', open: true })
            )
        ).toBe('not sent');
    });

    it('a rollback that closes the door hides the enemy, also when it restores terrain', async () => {
        const stored = { doors: closed, state: { doors: open } };

        for (const terrain of [
            undefined,
            { '0:4': { kind: 'difficult' } },
        ] as const)
            expect(
                await after(stored, (ctx) => {
                    const rows = ctx.participants.map((p, orderIndex) =>
                        splitParticipant(p, { orderIndex, isPending: false })
                    );

                    const state = buildSnapshotState(
                        ctx.scene,
                        rows,
                        diffParticipants(rows, rows),
                        ctx.meta.map && {
                            ...ctx.meta.map,
                            ...(terrain && { terrain }),
                        },
                        {
                            mapState: { removedEdges: [], doors: {}, fog: FOG },
                            mapRef: ctx.meta.mapRef,
                            mapStateChanged: true,
                        }
                    );

                    return createRollbackMutation(
                        async () => [{ seq: 4, state }],
                        async () => true
                    )(ctx, { actionIndex: 4 });
                })
            ).toEqual(HIDDEN);
    });

    it('a destroyed wall segment shows the enemy', async () => {
        const cells = [0, 1, 2, 3, 4].map((y) => `6:${y}`);

        const extra: Partial<BattleMapConfig> = {
            terrain: Object.fromEntries(
                cells.map((c) => [c, { kind: 'wall', blocksSight: true }])
            ),
            wallSegments: {
                s0: { ac: 1, hp: 1, maxHp: 1, cells, mods: {} },
            },
        };

        expect(
            await after({ walls: [], extra }, (ctx) => ({
                participants: ctx.participants,
                pending: ctx.pending,
                events: [],
                scene: {
                    map:
                        ctx.meta.map &&
                        attackSegment({
                            map: ctx.meta.map,
                            attacker: hero,
                            attack: hero.battleData.attacks[0],
                            segmentId: 's0',
                            rng: () => 0.9,
                            rules: DEFAULT_RULES,
                        }).map,
                },
            }))
        ).toEqual(SHOWN);
    });
});

it.each([
    ['restored edge', edges(true), [GAP]],
    ['removed edge', edges(false), []],
])(
    'library map, %s: no message and no reply carries the other base edges',
    async (_name, mutate, removedEdges) => {
        for (const isDM of [true, false]) {
            const sent = await runOn(
                loadedMap(
                    {
                        walls: [...WALLS, GAP],
                        bars: ['7:0:e'],
                        state: { removedEdges },
                    },
                    true
                ),
                mutate,
                isDM
            );

            const text = JSON.stringify(sent);

            expect(text).toContain(GAP);
            expect(text).not.toMatch(/5:[0134]:e|7:0:e|mapBase/);
        }
    }
);

describe.each([
    { name: 'own map', linked: false },
    { name: 'library map', linked: true },
])('a fog the DM opens by hand: $name', ({ linked }) => {
    const FAR = '9:2:e';

    const run = (end: number) =>
        [0, 1, 2, 3, 4].map((y): [number, number, number] => [y, 0, end]);

    const under = (over: Partial<BattleMapState> = {}) =>
        loadedMap(
            {
                walls: [...WALLS, GAP, FAR],
                doors: { '9:3:e': { open: false } },
                state: {
                    ...over,
                    fog: {
                        mode: 'reveal',
                        revealed: [...run(4)],
                        visionRadius: 6,
                    },
                },
            },
            linked
        );

    const publicScene = async (
        maps: ReturnType<typeof loadedMap>,
        mutate: Mutate
    ) => {
        const { published } = await runOn(maps, mutate);

        return (published[0].payload as ClientBattleDelta).scene;
    };

    it('a stroke of the brush carries the walls it opened, and those it closed', async () => {
        const stroke = (body: MapFogData) =>
            publicScene(under(), (ctx) => mapFogMutation(ctx, body));

        const open = await stroke({ add: [[2, 4, 6]] });

        expect(open.walls).toEqual({ add: [GAP], remove: [] });
        expect(open.map).toBeUndefined();
        expect(open.doors).toBeUndefined();

        const all = await stroke({ add: run(12) });

        expect(all.walls?.add.toSorted()).toEqual([...WALLS, GAP, FAR].sort());
        expect(all.doors).toEqual({ set: { '9:3:e': { open: false } } });
    });

    it('a door and a wall changed under it are no news: not in the scene, not in the log', async () => {
        for (const mutate of [
            (ctx: BattleMutationContext) =>
                mapDoorToggleMutation(ctx, { edge: '9:3:e', open: true }),
            (ctx: BattleMutationContext) =>
                mapEdgeRemoveMutation(ctx, { edges: [FAR], restore: false }),
        ]) {
            const { published } = await runOn(under(), mutate);

            const [frame, dm] = published.map((m) => JSON.stringify(m.payload));

            expect(frame).not.toMatch(/9:\d:e|battleLog/);
            expect(dm).toMatch(/9:\d:e/);
            expect(dm).toContain('battleLog');
        }
    });

    it('the server refuses a step into a wall the player was not told of', async () => {
        const maps = under();

        const boxed = [
            ...['e', 's'].map((side) => `10:4:${side}`),
            '9:4:e',
            '10:3:s',
        ];

        const walled = {
            ...maps,
            map: maps.map && {
                ...maps.map,
                walls: [...(maps.map.walls ?? []), ...boxed],
            },
        };

        const step = (ctx: BattleMutationContext) =>
            moveMutation(ctx, {
                participantId: 'hero',
                to: { x: 10, y: 4 },
            } as never);

        await expect(runOn(walled, step)).rejects.toMatchObject({
            message: API_ERRORS.BATTLE_UNREACHABLE,
        });
    });
});
