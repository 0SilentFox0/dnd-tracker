/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    userId: '',
    afters: [] as Array<() => unknown>,
    trigger: vi.fn(async (..._args: unknown[]) => undefined),
}));

vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: (cb: () => unknown) => m.afters.push(cb),
}));
vi.mock('@/lib/auth', () => ({ getSessionUserId: async () => m.userId }));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: m.trigger },
}));
vi.mock('@/lib/server/show/show-store', () => ({ clearShowWorld: vi.fn() }));
vi.mock('@/lib/server/call/livekit', () => ({
    isCallConfigured: () => false,
    closeCallRoom: vi.fn(),
    callPresence: vi.fn(),
}));
vi.mock('@/lib/server/sessions/summary-store', () => ({
    buildAndStoreSummary: vi.fn(),
}));
// the real Storage is shared with production
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: { from: () => ({ remove: async () => ({ error: null }) }) },
    }),
}));

import {
    addMarker,
    dropWorldCampaign,
    resetWorld,
    seedWorldCampaign,
    W,
    wid,
} from './fixtures/world-campaign';

import '@/lib/server/systems/registry';
import { prisma } from '@/lib/db';
import { patchView } from '@/lib/hooks/world/view-patch';
import { bakeTerrain, saveTerrain } from '@/lib/server/terrain/art-service';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import {
    deleteWorldMapHandler,
    updateWorldMapHandler,
} from '@/lib/server/world/map/handlers';
import {
    layerCreateHandler,
    layerDeleteHandler,
    layerHeroesHandler,
    layerPatchHandler,
} from '@/lib/server/world/map/layer-handlers';
import {
    createWorldMarkerHandler,
    deleteWorldMarkerHandler,
    updateWorldMarkerHandler,
} from '@/lib/server/world/map/marker-handlers';
import {
    createNoteHandler,
    deleteNoteHandler,
    updateNoteHandler,
} from '@/lib/server/world/map/note-handlers';
import { viewHandler } from '@/lib/server/world/map/view-handlers';
import {
    sessionPatchHandler,
    sessionStartHandler,
} from '@/lib/server/world/session-handlers';
import {
    enterHandler,
    restHandler,
    travelHandler,
} from '@/lib/server/world/travel/handlers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { WorldView, WorldViewEvent } from '@/types/campaign/world';

const C = W.campaign;

const OPEN = wid('open');

const FOGGED = wid('fogged');

const ON_DM_LAYER = wid('on-dm-layer');

const ON_ANN_LAYER = wid('on-ann-layer');

const DM_LAYER = wid('dm-layer');

const ANN_LAYER = wid('ann-layer');

const NOTE = wid('note');

const body = (data: unknown) =>
    new Request('http://x', { method: 'POST', body: JSON.stringify(data) });

const as = (userId: string, run: () => Promise<Response>) => async () => {
    m.userId = userId;

    return run();
};

const dm = (run: () => Promise<Response>) => as(W.dm, run);

const editMarker = (id: string, patch: object) =>
    dm(() => updateWorldMarkerHandler(body(patch), C, id));

const travelTo = (x: number, y: number) =>
    dm(() =>
        travelHandler(
            body({
                mapId: W.root,
                characterIds: [W.annHero],
                to: { x, y },
                rest: 'none',
            }),
            C
        )
    );

const enterCave = dm(() =>
    enterHandler(
        body({ markerId: W.gate, characterIds: [W.annHero], rest: 'none' }),
        C
    )
);

async function readView(userId: string, mapId: string) {
    m.userId = userId;

    const res = await viewHandler(
        new Request(`http://x/view?mapId=${mapId}`),
        C
    );

    return res.status === 200 ? ((await res.json()) as WorldView) : null;
}

const viewsOf = async (userId: string) => ({
    [W.root]: await readView(userId, W.root),
    [W.cave]: await readView(userId, W.cave),
});

const sent = (channel: string) =>
    m.trigger.mock.calls.flatMap(([name, kind, event]) =>
        name === channel && kind === 'world-changed' ? [event] : []
    );

/** The database gives heroes and equally sorted markers in no particular order. */
const ordered = (view: WorldView | null) =>
    view && {
        ...view,
        markers: view.markers.toSorted(
            (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)
        ),
        heroes: view.heroes.toSorted((a, b) => a.id.localeCompare(b.id)),
    };

const kindOf = (event: WorldViewEvent | undefined) => {
    if (!event) return 'nothing';

    const { view, journal } = event;

    const part = !view
        ? null
        : view.patch
          ? 'patch'
          : view.mapId
            ? 'map'
            : 'all maps';

    return [part, journal && 'journal'].filter(Boolean).join(' + ');
};

/** Runs the action and compares every player's event with what the view request answers before and after. */
async function observe(run: () => Promise<Response>) {
    const players = { ann: W.ann, bob: W.bob };

    const before = {
        ann: await viewsOf(W.ann),
        bob: await viewsOf(W.bob),
    };

    expect((await run()).status).toBeLessThan(300);
    m.trigger.mockClear();

    while (m.afters.length)
        await Promise.all(m.afters.splice(0).map((cb) => cb()));

    const kinds: Record<string, string> = {};

    for (const who of ['ann', 'bob'] as const) {
        const events = sent(
            `private-notify-${players[who]}`
        ) as WorldViewEvent[];

        expect(events.length).toBeLessThanOrEqual(1);

        const view = events[0]?.view;

        const after = await viewsOf(players[who]);

        for (const mapId of [W.root, W.cave]) {
            const was = before[who][mapId];

            if (view?.patch && view.mapId === mapId && was)
                expect(ordered(patchView(was, view.patch))).toEqual(
                    ordered(after[mapId])
                );
            else if (!view || view.mapId) {
                if (view?.mapId !== mapId)
                    expect(ordered(after[mapId])).toEqual(ordered(was));
            }
        }

        kinds[who] = kindOf(events[0]);
    }

    return {
        ...kinds,
        dm: kindOf(sent(`private-notify-${W.dm}`)[0] as WorldViewEvent),
        shared: sent(`private-show-${C}`).length,
    };
}

async function seedScene() {
    await resetWorld();
    await prisma.worldLayer.create({
        data: { id: DM_LAYER, mapId: W.root, name: 'dm', visibility: 'dm' },
    });
    await prisma.worldLayer.create({
        data: {
            id: ANN_LAYER,
            mapId: W.root,
            name: 'ann',
            visibility: 'heroes',
            heroes: { create: [{ characterId: W.annHero }] },
        },
    });
    await addMarker(OPEN, { alwaysVisible: true, x: 0.8, y: 0.8, sortOrder: 2 });
    await addMarker(FOGGED, { x: 0.9, y: 0.9, sortOrder: 3 });
    await addMarker(ON_DM_LAYER, { alwaysVisible: true, layerId: DM_LAYER });
    await addMarker(ON_ANN_LAYER, { alwaysVisible: true, layerId: ANN_LAYER });
    await prisma.worldReveal.createMany({
        data: [W.annHero, W.bobHero].map((characterId) => ({
            mapId: W.root,
            characterId,
            shape: { t: 'p', x: 0.2, y: 0.2 },
        })),
    });
    await prisma.worldNote.create({
        data: {
            id: NOTE,
            markerId: OPEN,
            authorUserId: W.ann,
            text: 'hello',
            visibility: 'public',
        },
    });
}

const NOBODY = { ann: 'nothing', bob: 'nothing', shared: 0 };

describe.skipIf(!isLocalDevDatabaseEnv())('who hears about a world change', () => {
    beforeAll(seedWorldCampaign);

    afterAll(dropWorldCampaign);

    beforeEach(async () => {
        m.afters.length = 0;
        await seedScene();
    });

    it.each<[string, () => Promise<Response>]>([
        ['a marker in the fog moves', editMarker(FOGGED, { x: 0.95, y: 0.95 })],
        ['a marker on a DM layer moves', editMarker(ON_DM_LAYER, { x: 0.1, y: 0.1 })],
        ['the DM note of a visible marker', editMarker(OPEN, { dmNote: 'secret' })],
        [
            'a marker is created in the fog',
            dm(() =>
                createWorldMarkerHandler(
                    body({
                        mapId: W.root,
                        kind: 'point',
                        name: 'Lair',
                        x: 0.95,
                        y: 0.1,
                    }),
                    C
                )
            ),
        ],
        ['a marker in the fog is deleted', dm(() => deleteWorldMarkerHandler(C, FOGGED))],
        [
            'a marker with a nested map is deleted in the fog',
            dm(() => deleteWorldMarkerHandler(C, W.gate)),
        ],
        [
            'a DM layer is created',
            dm(() => layerCreateHandler(body({ mapId: W.root, name: 'new' }), C, W.root)),
        ],
        [
            'a DM layer is edited',
            dm(() => layerPatchHandler(body({ name: 'x' }), C, DM_LAYER)),
        ],
        [
            'an unknown map is renamed',
            dm(() => updateWorldMapHandler(body({ name: 'x' }), C, W.cave)),
        ],
        ['an unknown map is deleted', dm(() => deleteWorldMapHandler(C, W.cave))],
        [
            'the DM writes a note on a marker in the fog',
            dm(() =>
                createNoteHandler(
                    body({ markerId: FOGGED, text: 'x', visibility: 'public' }),
                    C
                )
            ),
        ],
    ])('only the DM: %s', async (_name, run) => {
        const heard = await observe(run);

        expect(heard).toMatchObject(NOBODY);
        expect(heard.dm).toMatch(/^(map|all maps)$/);
        expect(JSON.stringify(m.trigger.mock.calls)).not.toMatch(
            /secret|Lair|"patch"/
        );
    });

    it('a visible marker moves: both players get it without the DM note', async () => {
        await prisma.worldMarker.update({
            where: { id: OPEN },
            data: { dmNote: 'secret' },
        });

        expect(await observe(editMarker(OPEN, { x: 0.7, y: 0.7 }))).toEqual({
            ann: 'patch',
            bob: 'patch',
            dm: 'map',
            shared: 1,
        });
        expect(JSON.stringify(m.trigger.mock.calls)).not.toContain('secret');
        expect(sent(`private-show-${C}`)).toEqual([
            {
                campaignId: C,
                mapId: null,
                seq: expect.any(Number),
                targeted: true,
            },
        ]);
    });

    it('a marker becomes visible or hidden together with its notes', async () => {
        await prisma.worldNote.create({
            data: {
                markerId: FOGGED,
                authorUserId: W.dm,
                text: 'found it',
                visibility: 'public',
            },
        });

        const both = { ann: 'patch', bob: 'patch' };

        expect(
            await observe(editMarker(FOGGED, { alwaysVisible: true }))
        ).toMatchObject(both);
        expect(
            await observe(editMarker(FOGGED, { alwaysVisible: false }))
        ).toMatchObject(both);
        expect(
            await observe(dm(() => deleteWorldMarkerHandler(C, OPEN)))
        ).toMatchObject(both);
    });

    it('a layer for one hero concerns that player only', async () => {
        expect(
            await observe(editMarker(ON_ANN_LAYER, { x: 0.3, y: 0.3 }))
        ).toMatchObject({ ann: 'patch', bob: 'nothing' });
        expect(
            await observe(
                dm(() =>
                    layerHeroesHandler(
                        body({ heroIds: [W.annHero, W.bobHero] }),
                        C,
                        ANN_LAYER
                    )
                )
            )
        ).toMatchObject({ ann: 'nothing', bob: 'map' });
    });

    it('a deleted DM layer leaves its markers to everyone', async () => {
        const remove = dm(() =>
            layerDeleteHandler(
                new Request('http://x/?markers=ungroup'),
                C,
                DM_LAYER
            )
        );

        expect(await observe(remove)).toMatchObject({
            ann: 'patch',
            bob: 'patch',
        });
    });

    it('notes: public ones reach the others, a hidden one disappears', async () => {
        const edit = (patch: object) =>
            as(W.ann, () => updateNoteHandler(body(patch), C, NOTE));

        expect(await observe(edit({ text: 'new' }))).toEqual({
            ann: 'patch',
            bob: 'patch',
            dm: 'map',
            shared: 1,
        });
        expect(await observe(edit({ visibility: 'private' }))).toMatchObject({
            ann: 'patch',
            bob: 'patch',
        });

        await edit({ text: 'my secret' })();

        expect(m.afters).toEqual([]);

        expect(await observe(edit({ visibility: 'public' }))).toMatchObject({
            ann: 'patch',
            bob: 'patch',
        });
        expect(
            await observe(as(W.ann, () => deleteNoteHandler(C, NOTE)))
        ).toMatchObject({ ann: 'patch', bob: 'patch' });
    });

    it('a walk opens fog for its player and leaves the sight of the other', async () => {
        expect(await observe(travelTo(0.88, 0.88))).toEqual({
            ann: 'patch + journal',
            bob: 'patch',
            dm: 'map + journal',
            shared: 1,
        });
        expect(await observe(travelTo(0.9, 0.6))).toMatchObject({
            ann: 'patch + journal',
            bob: 'nothing',
        });
    });

    it('going to another map: everyone reads again, the log is for the owner', async () => {
        expect(await observe(enterCave)).toEqual({
            ann: 'all maps + journal',
            bob: 'all maps',
            dm: 'all maps + journal',
            shared: 1,
        });
    });

    it('a known map is edited or deleted: only for those who know it', async () => {
        await enterCave();
        m.afters.length = 0;

        const known = { ann: 'all maps', bob: 'nothing', dm: 'all maps' };

        expect(
            await observe(
                dm(() => updateWorldMapHandler(body({ name: 'x' }), C, W.cave))
            )
        ).toMatchObject(known);
        expect(
            await observe(dm(() => deleteWorldMapHandler(C, W.cave)))
        ).toMatchObject(known);
    });

    it('a rest changes only the log of the rested', async () => {
        const rest = dm(() =>
            restHandler(
                body({
                    mapId: W.root,
                    characterIds: [W.annHero],
                    kind: 'long',
                }),
                C
            )
        );

        expect(await observe(rest)).toEqual({
            ann: 'journal',
            bob: 'nothing',
            dm: 'journal',
            shared: 1,
        });
    });

    it('a session starts and ends: the log and the trail are read again, no view is', async () => {
        const journal = {
            ann: 'journal',
            bob: 'journal',
            dm: 'journal',
            shared: 1,
        };

        const start = dm(() => sessionStartHandler(body({ name: 'One' }), C));

        expect(await observe(start)).toEqual(journal);

        const { id } = await prisma.worldSession.findFirstOrThrow({
            where: { campaignId: C, endedAt: null },
        });

        const end = dm(() => sessionPatchHandler(body({ end: true }), C, id));

        expect(await observe(end)).toEqual(journal);
        expect(
            m.trigger.mock.calls.filter(([, kind]) => kind === 'session-changed')
        ).toHaveLength(3);
    });

    describe('terrain painted on a map', () => {
        const owner = { worldMapId: W.cave };

        const BAKED = '/baked.webp';

        const save = async () => {
            await saveTerrain(owner, {
                scene: emptyScene(
                    'world',
                    { w: 1024, h: 1024 },
                    'color',
                    1,
                    'grass'
                ),
                expectedSceneVersion: 0,
            });

            return new Response();
        };

        const bake = async () => {
            await bakeTerrain(owner, {
                sceneVersion: 1,
                bakedUrl: BAKED,
                width: 1024,
                height: 1024,
            });

            return new Response();
        };

        it('a player who does not know the map hears nothing', async () => {
            expect(await observe(save)).toEqual({ ...NOBODY, dm: 'nothing' });
            expect(await observe(bake)).toEqual({ ...NOBODY, dm: 'all maps' });
        });

        it('a player who knows it reads it again, with the other maps that list its picture', async () => {
            await enterCave();
            m.afters.length = 0;

            const pictureOnRoot = async () =>
                (await readView(W.ann, W.root))?.maps.find(
                    (map) => map.id === W.cave
                )?.imageUrl;

            expect(await observe(save)).toEqual({ ...NOBODY, dm: 'nothing' });
            expect(await pictureOnRoot()).not.toBe(BAKED);
            expect(await observe(bake)).toEqual({
                ann: 'all maps',
                bob: 'nothing',
                dm: 'all maps',
                shared: 1,
            });
            expect(await pictureOnRoot()).toBe(BAKED);
        });
    });

    it('a change too big for one message asks to read the map again', async () => {
        await prisma.worldMarker.updateMany({
            where: { id: ON_DM_LAYER },
            data: { description: 'long '.repeat(2500) },
        });

        expect(
            await observe(editMarker(ON_DM_LAYER, { layerId: null }))
        ).toMatchObject({ ann: 'map', bob: 'map' });
    });
});
