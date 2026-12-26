/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { randomUUID } from 'node:crypto';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const m = vi.hoisted(() => ({
    userId: '',
    afters: [] as Array<() => unknown>,
    trigger: vi.fn(async () => undefined),
    remove: vi.fn(async (_paths: string[]) => ({ error: null })),
}));

vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: (cb: () => unknown) => m.afters.push(cb),
}));
vi.mock('@/lib/auth', () => ({ getSessionUserId: async () => m.userId }));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: m.trigger },
}));
// the real Storage is shared with production
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: { from: () => ({ remove: m.remove }) },
    }),
}));

import { WORLD_ACTIONS } from '../actions/world';
import { chatCaller } from '../caller';
import { createActionCatalog } from '../catalog';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { createAssistantExecutor } from '@/lib/server/assistant/execution/execute';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import {
    addMarker,
    dropWorldCampaign,
    resetWorld,
    seedWorldCampaign,
    W,
    wid,
} from '@/lib/server/world/__tests__/fixtures/world-campaign';
import {
    createWorldMapHandler,
    deleteWorldMapHandler,
    updateWorldMapHandler,
} from '@/lib/server/world/map/handlers';
import {
    createWorldMarkerHandler,
    updateWorldMarkerHandler,
} from '@/lib/server/world/map/marker-handlers';
import { updateNoteHandler } from '@/lib/server/world/map/note-handlers';
import { viewHandler } from '@/lib/server/world/map/view-handlers';
import {
    enterHandler,
    exitHandler,
    travelHandler,
} from '@/lib/server/world/travel/handlers';
import { fromJson } from '@/lib/utils/common/records/json';
import type { WorldMarker, WorldView } from '@/types/campaign/world';

const C = W.campaign;

const OTHER = wid('other-campaign');

const FOREIGN_MAP = wid('foreign-map');

const FOREIGN_MARKER = wid('foreign-marker');

const FOREIGN_LAYER = wid('foreign-layer');

const DM_LAYER = wid('dm-layer');

const CAVE_LAYER = wid('cave-layer');

const IN_CAVE = wid('in-cave');

const FREE = wid('free');

const heroes = [W.annHero, W.bobHero];

const zone = {
    mapId: W.root,
    kind: 'zone',
    x: 0.5,
    y: 0.5,
    name: 'Ambush',
    polygon: [
        [0.1, 0.1],
        [0.3, 0.1],
        [0.2, 0.3],
    ],
};

const point = { mapId: W.root, kind: 'point', x: 0.2, y: 0.2, name: 'Lair' };

const picture = () =>
    `https://storage.invalid/storage/v1/object/public/world-maps/${C}/${randomUUID().replace(/-/g, '')}.webp`;

const mask = () => picture().replace(`${C}/`, `${C}/terrain/`);

const newMap = (over: object = {}) => ({
    name: 'Hall',
    imageUrl: picture(),
    width: 100,
    height: 100,
    ...over,
});

const pathOf = (url: string) => url.split('/world-maps/')[1];

const executor = createAssistantExecutor({
    catalog: createActionCatalog(WORLD_ACTIONS),
});

const caller = chatCaller(C, W.dm, null, 'uk');

async function assistant(operation: string, input: unknown) {
    const sent = await executor.dispatchAction(caller, {
        actionId: `world.${operation}`,
        input,
        requestId: randomUUID(),
    });

    if (sent.kind !== 'pending') throw new Error(`Unexpected ${sent.kind}`);

    const receipt = await executor.confirmIntent(caller.actor, sent.intent.id);

    expect(receipt).toMatchObject({
        status: 'applied',
        effectsStatus: 'complete',
    });

    return receipt.result?.data;
}

const refusal = (run: Promise<unknown>) =>
    run.then(
        () => null,
        (e: { status?: number; message: string }) => ({
            status: e.status,
            error: e.message,
        })
    );

const body = (data: unknown) =>
    new Request('http://x', { method: 'POST', body: JSON.stringify(data) });

async function httpRefusal(run: () => Promise<Response>) {
    m.userId = W.dm;

    const res = await run();

    return { status: res.status, error: (await res.json()).errorKey };
}

const flush = async () => {
    while (m.afters.length)
        await Promise.all(m.afters.splice(0).map((cb) => cb()));
};

const removed = () => m.remove.mock.calls.flatMap(([paths]) => paths);

async function seenByAnn() {
    m.userId = W.ann;

    const res = await viewHandler(new Request(`http://x/v?mapId=${W.root}`), C);

    return ((await res.json()) as WorldView).markers.map((marker) => marker.id);
}

const addLayer = (id: string, mapId: string, imageUrl: string | null = null) =>
    prisma.worldLayer.create({
        data: { id, mapId, name: id, visibility: 'dm', imageUrl },
    });

const gameMinutes = async () =>
    (await prisma.campaign.findUniqueOrThrow({ where: { id: C } })).gameMinutes;

describe.skipIf(!isLocalDevDatabaseEnv())(
    'the assistant writes the world like HTTP does',
    () => {
        beforeAll(async () => {
            vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://storage.invalid');
            vi.stubEnv('STORAGE_DELETE', 'true');
            await seedWorldCampaign();
            await prisma.campaign.create({
                data: {
                    id: OTHER,
                    name: 'Other',
                    inviteCode: OTHER,
                    dmUserId: W.dm,
                    worldMaps: {
                        create: {
                            id: FOREIGN_MAP,
                            name: 'Foreign',
                            imageUrl: '/foreign.webp',
                            width: 10,
                            height: 10,
                        },
                    },
                },
            });
            await addMarker(FOREIGN_MARKER, { mapId: FOREIGN_MAP });
            await addLayer(FOREIGN_LAYER, FOREIGN_MAP);
        });

        beforeEach(async () => {
            await resetWorld();
            await prisma.worldMap.updateMany({
                where: { campaignId: C },
                data: { fogEnabled: false },
            });
            await addMarker(FREE);
            await addMarker(IN_CAVE, { mapId: W.cave });
            await addLayer(DM_LAYER, W.root);
            await addLayer(CAVE_LAYER, W.cave);
            m.userId = W.dm;
            m.afters.length = 0;
            vi.clearAllMocks();
        });

        afterAll(async () => {
            await prisma.campaign.deleteMany({ where: { id: OTHER } });
            await dropWorldCampaign();
            vi.unstubAllEnvs();
        });

        it.each([
            ['zone', zone],
            ['point', point],
        ])('a %s on a DM-only layer keeps every field and stays hidden', async (_kind, input) => {
            const fields = {
                layerId: DM_LAYER,
                description: 'Bandits wait here',
                labelMode: 'always',
                fillOpacity: 0.4,
                color: '#aa0000',
            };

            const made = fromJson<WorldMarker>(
                await assistant('markers.create', { ...input, ...fields })
            );

            expect(made).toMatchObject(fields);
            expect(
                await prisma.worldMarker.findUnique({ where: { id: made.id } })
            ).toMatchObject(fields);

            const hidden = await seenByAnn();

            expect(hidden).toContain(FREE);
            expect(hidden).not.toContain(made.id);

            await prisma.worldLayer.update({
                where: { id: DM_LAYER },
                data: { visibility: 'all' },
            });

            expect(await seenByAnn()).toContain(made.id);
        });

        it('stores the same row as HTTP does', async () => {
            const input = {
                ...zone,
                layerId: DM_LAYER,
                description: 'd',
                labelMode: 'hidden',
            };

            const byHttp = (await (
                await createWorldMarkerHandler(body(input), C)
            ).json()) as WorldMarker;

            const byAssistant = fromJson<WorldMarker>(
                await assistant('markers.create', input)
            );

            expect({ ...byAssistant, id: '', sortOrder: 0 }).toEqual({
                ...byHttp,
                id: '',
                sortOrder: 0,
            });
        });

        const parent = (mapId: string, parentMarkerId: string) => ({
            operation: 'maps.update',
            input: { mapId, patch: { parentMarkerId } },
            http: () => updateWorldMapHandler(body({ parentMarkerId }), C, mapId),
        });

        const layerOf = (layerId: string) => ({
            operation: 'markers.update',
            input: { markerId: FREE, patch: { layerId } },
            http: () => updateWorldMarkerHandler(body({ layerId }), C, FREE),
        });

        const made = (data: object) => ({
            operation: 'markers.create',
            input: data,
            http: () => createWorldMarkerHandler(body(data), C),
        });

        const nested = (parentMarkerId?: string) => {
            const data = newMap(parentMarkerId ? { parentMarkerId } : {});

            return {
                operation: 'maps.create',
                input: data,
                http: () => createWorldMapHandler(body(data), C),
            };
        };

        it.each([
            ['the root map under its own marker', parent(W.root, FREE), 409, API_ERRORS.WORLD_ROOT_IMMOVABLE],
            ['a map under a marker inside itself', parent(W.cave, IN_CAVE), 409, API_ERRORS.WORLD_MOVE_CYCLE],
            ['a map under a marker of another campaign', parent(W.cave, FOREIGN_MARKER), 404, API_ERRORS.WORLD_MARKER_NOT_FOUND],
            ['a map under an unknown marker', parent(W.cave, 'none'), 404, API_ERRORS.WORLD_MARKER_NOT_FOUND],
            ['a new map under a taken marker', nested(W.gate), 409, API_ERRORS.WORLD_NESTED_EXISTS],
            ['a new map under a marker of another campaign', nested(FOREIGN_MARKER), 404, API_ERRORS.WORLD_MARKER_NOT_FOUND],
            ['a second root map', nested(), 409, API_ERRORS.WORLD_ROOT_EXISTS],
            ['a new zone on a layer of another map', made({ ...zone, layerId: CAVE_LAYER }), 404, API_ERRORS.WORLD_LAYER_NOT_FOUND],
            ['a new point on a layer of another campaign', made({ ...point, layerId: FOREIGN_LAYER }), 404, API_ERRORS.WORLD_LAYER_NOT_FOUND],
            ['a marker moved to a layer of another map', layerOf(CAVE_LAYER), 404, API_ERRORS.WORLD_LAYER_NOT_FOUND],
        ])('refuses %s', async (_name, { operation, input, http }, status, error) => {
            const world = () =>
                Promise.all([
                    prisma.worldMap.findMany({ orderBy: { id: 'asc' } }),
                    prisma.worldMarker.findMany({ orderBy: { id: 'asc' } }),
                    prisma.assistantIntent.count({ where: { campaignId: C } }),
                ]);

            const before = await world();

            expect(await httpRefusal(http)).toEqual({ status, error });
            expect(await refusal(assistant(operation, input))).toEqual({
                status,
                error,
            });
            expect(await world()).toEqual(before);
        });

        it('a layer deleted after the proposal makes it stale', async () => {
            const sent = await executor.dispatchAction(caller, {
                actionId: 'world.markers.create',
                input: { ...zone, layerId: DM_LAYER },
                requestId: randomUUID(),
            });

            if (sent.kind !== 'pending') throw new Error(sent.kind);

            await prisma.worldLayer.delete({ where: { id: DM_LAYER } });

            expect(
                await refusal(
                    executor.confirmIntent(caller.actor, sent.intent.id)
                )
            ).toEqual({ status: 409, error: API_ERRORS.ASSISTANT_PROPOSAL_STALE });
            expect(
                await prisma.worldMarker.count({ where: { name: zone.name } })
            ).toBe(0);
        });

        it('refuses a marker taken by another nested map', async () => {
            const taken = wid('taken');

            await addMarker(taken);
            await prisma.worldMap.create({
                data: { ...newMap(), campaignId: C, parentMarkerId: taken },
            });

            const move = parent(W.cave, taken);

            const refused = {
                status: 409,
                error: API_ERRORS.WORLD_NESTED_EXISTS,
            };

            expect(await httpRefusal(move.http)).toEqual(refused);
            expect(await refusal(assistant(move.operation, move.input))).toEqual(
                refused
            );
        });

        it('moves a nested map to a free marker', async () => {
            await assistant('maps.update', parent(W.cave, FREE).input);

            expect(
                await prisma.worldMap.findUnique({ where: { id: W.cave } })
            ).toMatchObject({ parentMarkerId: FREE });
        });

        it.each([
            ['keeps the old picture while a layer shows it', true],
            ['removes the old picture nobody shows', false],
        ])('%s', async (_name, shown) => {
            const old = picture();

            await prisma.worldMap.update({
                where: { id: W.root },
                data: { imageUrl: old },
            });

            if (shown) await addLayer(wid('picture-layer'), W.cave, old);

            await assistant('maps.update', {
                mapId: W.root,
                patch: { imageUrl: picture() },
            });

            expect(removed()).toEqual(shown ? [] : [pathOf(old)]);
        });

        it.each([
            ['HTTP', async () => {
                await deleteWorldMapHandler(C, W.cave);
                await flush();
            }],
            ['the assistant', () => assistant('maps.delete', { mapId: W.cave })],
            ['the assistant with the marker', () =>
                assistant('markers.delete', { markerId: W.gate })],
        ])('%s removes the picture and the terrain files of a deleted map', async (_name, remove) => {
            const [image, layerImage, painted, anim] = [
                picture(),
                picture(),
                mask(),
                mask(),
            ];

            await prisma.worldMap.update({
                where: { id: W.cave },
                data: { imageUrl: image },
            });
            await prisma.worldLayer.update({
                where: { id: CAVE_LAYER },
                data: { imageUrl: layerImage },
            });
            await prisma.terrainArt.create({
                data: {
                    worldMapId: W.cave,
                    scene: { masks: [painted] },
                    animUrl: anim,
                },
            });

            await remove();

            expect(removed().sort()).toEqual(
                [image, layerImage, painted, anim].map(pathOf).sort()
            );
        });

        const road = {
            mapId: W.root,
            characterIds: heroes,
            to: { x: 0.6, y: 0.6 },
            rest: 'short',
            minutes: 45,
        };

        const gate = {
            markerId: W.gate,
            characterIds: heroes,
            rest: 'none',
            minutes: 45,
        };

        const out = {
            mapId: W.cave,
            characterIds: heroes,
            rest: 'none',
            minutes: 45,
        };

        it.each([
            ['travel', W.root, road, travelHandler],
            ['enter', W.root, gate, enterHandler],
            ['exit', W.cave, out, exitHandler],
        ])('%s moves the clock as far as HTTP does', async (operation, from, input, http) => {
            const start = async () => {
                await prisma.worldPosition.updateMany({
                    where: { campaignId: C },
                    data: { mapId: from },
                });

                return gameMinutes();
            };

            const before = await start();

            expect((await http(body(input), C)).status).toBe(200);

            const spent = (await gameMinutes()) - before;

            const again = await start();

            await assistant(operation, input);

            expect(spent).toBeGreaterThanOrEqual(45);
            expect((await gameMinutes()) - again).toBe(spent);
        });

        it('an edit of a private note announces nothing', async () => {
            const note = await prisma.worldNote.create({
                data: {
                    markerId: FREE,
                    authorUserId: W.dm,
                    visibility: 'private',
                    text: 'old',
                },
            });

            await updateNoteHandler(body({ text: 'http' }), C, note.id);
            await flush();
            await assistant('notes.update', {
                noteId: note.id,
                patch: { text: 'new' },
            });

            expect(m.trigger).not.toHaveBeenCalled();
            expect(
                await prisma.worldNote.findUnique({ where: { id: note.id } })
            ).toMatchObject({ text: 'new', visibility: 'private' });
        });
    }
);
