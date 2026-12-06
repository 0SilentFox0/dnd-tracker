import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    access: vi.fn(),
    dm: vi.fn(),
    ownedMarker: vi.fn(),
    findMarker: vi.fn(),
    findPage: vi.fn(),
    createPage: vi.fn(),
    updateManyPage: vi.fn(),
    show: vi.fn(),
    heroes: vi.fn(),
    scope: vi.fn(),
    layers: vi.fn(),
    ownedPath: vi.fn(),
    removeFiles: vi.fn(),
    countBanner: vi.fn(),
    findMap: vi.fn(),
    findQuests: vi.fn(),
    findPins: vi.fn(),
    queryRaw: vi.fn(),
    countBattles: vi.fn(),
    countTracks: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldMarker: { findUnique: m.findMarker },
        worldMap: { findUnique: m.findMap },
        quest: { findMany: m.findQuests },
        worldEnemyPin: { findMany: m.findPins },
        $queryRaw: m.queryRaw,
        battleScene: { count: m.countBattles },
        campaignTrack: { count: m.countTracks },
        campaignShow: { findUnique: m.show },
        worldLocationPage: {
            findUnique: m.findPage,
            create: m.createPage,
            updateMany: m.updateManyPage,
            count: m.countBanner,
        },
    },
}));
vi.mock('@/lib/server/scenario/index-store', () => ({
    ensureFreshIndex: vi.fn(),
    refreshPageFacts: vi.fn(),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: m.access,
    requireDM: m.dm,
}));
vi.mock('@/lib/server/world/map-handlers', () => ({
    ownedMarker: m.ownedMarker,
}));
vi.mock('@/lib/server/world/travel-store', () => ({
    activePlayerHeroes: m.heroes,
}));
vi.mock('@/lib/server/world/view-handlers', () => ({
    readViewerScope: m.scope,
}));
vi.mock('@/lib/server/world/layer-store', () => ({
    listLayerInputs: m.layers,
}));
vi.mock('@/lib/supabase/world-map-storage', () => ({
    ownedLocationPath: m.ownedPath,
    removeLocationFiles: m.removeFiles,
}));

import {
    getLocationPageHandler,
    putLocationPageHandler,
} from '../location-page-handlers';

import { API_ERRORS } from '@/lib/constants/api-errors';

const doc = (visible: string) => ({
    type: 'doc',
    content: [
        {
            type: 'paragraph',
            content: [
                { type: 'text', text: visible },
                { type: 'text', text: 'LEAK', marks: [{ type: 'secret' }] },
            ],
        },
    ],
});

const imgDoc = (src: string) => ({
    type: 'doc',
    content: [{ type: 'image', attrs: { src } }],
});

const pageRow = (version = 2) => ({
    markerId: 'k1',
    bannerUrl: null,
    gallery: [],
    kind: null,
    lore: doc('lore'),
    facts: { tags: [], fields: [], text: doc('facts') },
    inside: doc('inside'),
    battleIds: ['b1'],
    trackIds: ['t1'],
    rollTables: [{ id: 'r', title: 'R', rows: [] }],
    version,
});

const square = [
    [0.2, 0.2],
    [0.8, 0.2],
    [0.8, 0.8],
    [0.2, 0.8],
    [0.2, 0.2],
];

const markerRow = (
    over: {
        fog?: boolean;
        alwaysVisible?: boolean;
        id?: string;
        name?: string;
        x?: number;
        y?: number;
        layerId?: string | null;
        zone?: boolean;
        childMap?: { id: string; name: string } | null;
    } = {}
) => ({
    id: over.id ?? 'k1',
    mapId: 'map1',
    kind: over.zone ? 'zone' : 'point',
    x: over.x ?? 0.5,
    y: over.y ?? 0.5,
    polygon: over.zone ? square : null,
    name: over.name ?? 'Tavern',
    icon: 'city',
    color: null,
    dmNote: null,
    description: null,
    alwaysVisible: over.alwaysVisible ?? false,
    sortOrder: 0,
    layerId: over.layerId ?? null,
    labelMode: null,
    fillOpacity: null,
    childMap: over.childMap ?? null,
    map: {
        id: 'map1',
        campaignId: 'c1',
        name: 'M',
        parentMarkerId: null,
        imageUrl: '/m.svg',
        width: 100,
        height: 100,
        fogEnabled: over.fog ?? false,
        revealRadius: 0.1,
        entryX: 0.5,
        entryY: 0.5,
        updatedAt: new Date(0),
    },
});

const json = async (res: Response) => res.json();

const putReq = (body: unknown) =>
    new Request('http://x', {
        method: 'PUT',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });

beforeEach(() => {
    vi.resetAllMocks();
    m.ownedMarker.mockResolvedValue({ id: 'k1', campaignId: 'c1' });
    m.heroes.mockResolvedValue([{ id: 'h1' }]);
    m.scope.mockResolvedValue({
        allowed: new Set(['map1']),
        reveals: [],
        allMaps: [],
        positions: [],
    });
    m.layers.mockResolvedValue([]);
    m.show.mockResolvedValue(null);
    m.findMarker.mockResolvedValue(markerRow());
    m.findQuests.mockResolvedValue([]);
    m.findPins.mockResolvedValue([]);
    m.queryRaw.mockResolvedValue([]);
});

describe('GET location page', () => {
    it('gives the DM the full page', async () => {
        m.access.mockResolvedValue({ isDM: true, userId: 'u1' });
        m.findPage.mockResolvedValue(pageRow());

        const res = await getLocationPageHandler('c1', 'k1');

        const body = await json(res);

        expect(body.canEdit).toBe(true);
        expect(body.page.battleIds).toEqual(['b1']);
        expect(JSON.stringify(body)).toContain('LEAK');
    });

    it('strips secrets and DM-only keys for a player', async () => {
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findMarker.mockResolvedValue(markerRow());
        m.findPage.mockResolvedValue(pageRow());

        const res = await getLocationPageHandler('c1', 'k1');

        const text = JSON.stringify(await json(res));

        expect(res.status).toBe(200);
        expect(text).not.toContain('LEAK');
        expect(text).not.toContain('"secret"');
        expect(text).not.toContain('battleIds');
        expect(text).not.toContain('rollTables');
        expect(text).toContain('lore');
    });

    it('leaks none of battleIds, trackIds, rollTables to a player at any depth', async () => {
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findPage.mockResolvedValue({
            ...pageRow(),
            battleIds: ['b1'],
            trackIds: ['t1'],
            rollTables: [{ id: 'r1', title: 'Loot', rows: ['gold'] }],
        });

        const body = await json(await getLocationPageHandler('c1', 'k1'));

        const keys = new Set<string>();

        const walk = (v: unknown) => {
            if (Array.isArray(v)) v.forEach(walk);
            else if (v && typeof v === 'object')
                for (const [k, x] of Object.entries(v)) {
                    keys.add(k);
                    walk(x);
                }
        };

        walk(body);
        expect(keys.has('battleIds')).toBe(false);
        expect(keys.has('trackIds')).toBe(false);
        expect(keys.has('rollTables')).toBe(false);
        expect(JSON.stringify(body)).not.toContain('Loot');
    });

    it('returns an empty version-0 page when none was saved yet', async () => {
        m.access.mockResolvedValue({ isDM: true, userId: 'u1' });
        m.findPage.mockResolvedValue(null);

        const body = await json(await getLocationPageHandler('c1', 'k1'));

        expect(body.page.version).toBe(0);
        expect(body.page.lore.content).toEqual([]);
    });

    it('404s a player on a fogged marker', async () => {
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findMarker.mockResolvedValue(markerRow({ fog: true }));

        const res = await getLocationPageHandler('c1', 'k1');

        expect(res.status).toBe(404);
        expect(m.findPage).not.toHaveBeenCalled();
    });

    it('lets a player in on a fogged alwaysVisible marker', async () => {
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findMarker.mockResolvedValue(
            markerRow({ fog: true, alwaysVisible: true })
        );
        m.findPage.mockResolvedValue(null);

        expect((await getLocationPageHandler('c1', 'k1')).status).toBe(200);
    });

    it('404s a player when the map is not known to them', async () => {
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findMarker.mockResolvedValue(markerRow());
        m.scope.mockResolvedValue({ allowed: new Set(), reveals: [] });

        expect((await getLocationPageHandler('c1', 'k1')).status).toBe(404);
    });

    it('404s a player when the layer is hidden from them', async () => {
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findMarker.mockResolvedValue(markerRow({ layerId: 'l1' }));
        m.layers.mockResolvedValue([
            { id: 'l1', visibility: 'dm', heroIds: [] },
        ]);

        expect((await getLocationPageHandler('c1', 'k1')).status).toBe(404);
    });

    it('passes through the ownership error for another campaign marker', async () => {
        m.access.mockResolvedValue({ isDM: true, userId: 'u1' });
        m.ownedMarker.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        expect((await getLocationPageHandler('c1', 'k9')).status).toBe(403);
        expect(m.findPage).not.toHaveBeenCalled();
    });
});

describe('PUT location page', () => {
    beforeEach(() => {
        m.dm.mockResolvedValue({ isDM: true, userId: 'u1' });
    });

    it('creates the first version with expectedVersion 0', async () => {
        m.createPage.mockResolvedValue(pageRow(1));

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 0, lore: doc('x') }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.createPage).toHaveBeenCalledOnce();
        expect((await json(res)).page.version).toBe(1);
    });

    it('updates with a matching version and bumps it', async () => {
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage.mockResolvedValue(pageRow(3));

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 2, kind: 'city' }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.updateManyPage).toHaveBeenCalledWith({
            where: { markerId: 'k1', version: 2 },
            data: { kind: 'city', version: { increment: 1 } },
        });
    });

    it('returns 409 with the current version on a mismatch', async () => {
        m.updateManyPage.mockResolvedValue({ count: 0 });
        m.findPage.mockResolvedValue(pageRow(5));

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 2, kind: 'city' }),
            'c1',
            'k1'
        );

        const body = await json(res);

        expect(res.status).toBe(409);
        expect(body.error).toBe(API_ERRORS.WORLD_LOCATION_CONFLICT);
        expect(body.issues).toEqual({ currentVersion: 5 });
    });

    it('returns 409 when a concurrent first save wins', async () => {
        m.createPage.mockRejectedValue({ code: 'P2002' });
        m.findPage.mockResolvedValue(pageRow(1));

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 0 }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(409);
    });

    it('rejects a banner that is not in this campaign storage', async () => {
        m.ownedPath.mockReturnValue(null);

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, bannerUrl: 'https://evil/x.jpg' }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(400);
        expect(m.updateManyPage).not.toHaveBeenCalled();
    });

    it('accepts an owned banner', async () => {
        m.ownedPath.mockReturnValue('c1/location/a.jpg');
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage.mockResolvedValue(pageRow(2));

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, bannerUrl: 'https://s/a.jpg' }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
    });

    it('discards the replaced banner file after a successful save', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage
            .mockResolvedValueOnce({
                ...pageRow(1),
                bannerUrl: 'https://s/old.jpg',
            })
            .mockResolvedValue({
                ...pageRow(2),
                bannerUrl: 'https://s/new.jpg',
            });
        m.countBanner.mockResolvedValue(0);

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, bannerUrl: 'https://s/new.jpg' }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.removeFiles).toHaveBeenCalledWith('c1', ['https://s/old.jpg']);
    });

    it('discards an inline image removed from the lore', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.queryRaw.mockResolvedValue([]);
        m.countBanner.mockResolvedValue(0);
        m.findPage
            .mockResolvedValueOnce({ ...pageRow(1), lore: imgDoc('https://s/i.png') })
            .mockResolvedValue({ ...pageRow(2), lore: doc('x') });

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, lore: doc('x') }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.removeFiles).toHaveBeenCalledWith('c1', ['https://s/i.png']);
    });

    it('keeps a removed inline image still used elsewhere', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.queryRaw.mockResolvedValue([{ n: 1 }]);
        m.countBanner.mockResolvedValue(0);
        m.findPage
            .mockResolvedValueOnce({ ...pageRow(1), lore: imgDoc('https://s/i.png') })
            .mockResolvedValue({ ...pageRow(2), lore: doc('x') });

        await putLocationPageHandler(
            putReq({ expectedVersion: 1, lore: doc('x') }),
            'c1',
            'k1'
        );

        expect(m.removeFiles).not.toHaveBeenCalled();
    });

    it('keeps an inline image that stays in the saved doc', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage
            .mockResolvedValueOnce({ ...pageRow(1), lore: imgDoc('https://s/i.png') })
            .mockResolvedValue({ ...pageRow(2), lore: imgDoc('https://s/i.png') });

        await putLocationPageHandler(
            putReq({ expectedVersion: 1, lore: imgDoc('https://s/i.png') }),
            'c1',
            'k1'
        );

        expect(m.removeFiles).not.toHaveBeenCalled();
    });

    it('keeps the old banner file when the save conflicts', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 0 });
        m.findPage.mockResolvedValue({
            ...pageRow(3),
            bannerUrl: 'https://s/old.jpg',
        });

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, bannerUrl: 'https://s/new.jpg' }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(409);
        expect(m.removeFiles).not.toHaveBeenCalled();
    });

    it('does not touch files when the banner is not in the patch', async () => {
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage.mockResolvedValue(pageRow(2));

        await putLocationPageHandler(
            putReq({ expectedVersion: 1, kind: 'city' }),
            'c1',
            'k1'
        );

        expect(m.removeFiles).not.toHaveBeenCalled();
    });

    it('rejects an inline image outside this campaign location storage', async () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
        m.ownedPath.mockReturnValue(null);

        const res = await putLocationPageHandler(
            putReq({
                expectedVersion: 1,
                lore: {
                    type: 'doc',
                    content: [
                        {
                            type: 'image',
                            attrs: {
                                src: 'https://abc.supabase.co/storage/v1/object/public/world-maps/other/location/a.webp',
                            },
                        },
                    ],
                },
            }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(400);
        expect(m.updateManyPage).not.toHaveBeenCalled();
    });

    it('is blocked for non-DMs by requireDM', async () => {
        m.dm.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 0 }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(403);
        expect(m.createPage).not.toHaveBeenCalled();
    });

    it('rejects battle or track ids of another campaign', async () => {
        m.countBattles.mockResolvedValue(1);
        m.countTracks.mockResolvedValue(0);

        const res = await putLocationPageHandler(
            putReq({
                expectedVersion: 1,
                battleIds: ['b1'],
                trackIds: ['foreign'],
            }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(400);
        expect((await json(res)).error).toBe(API_ERRORS.WORLD_LINK_FOREIGN);
        expect(m.countTracks).toHaveBeenCalledWith({
            where: { campaignId: 'c1', id: { in: ['foreign'] } },
        });
        expect(m.updateManyPage).not.toHaveBeenCalled();
    });

    it('ignores an already-attached deleted battle and accepts a new owned one', async () => {
        m.findPage.mockResolvedValue(pageRow(2));
        m.countBattles.mockResolvedValue(1);
        m.countTracks.mockResolvedValue(0);
        m.updateManyPage.mockResolvedValue({ count: 1 });

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 2, battleIds: ['b1', 'new'] }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.countBattles).toHaveBeenCalledWith({
            where: { campaignId: 'c1', id: { in: ['new'] } },
        });
    });

    it('rejects a foreign new id even when other ids are already attached', async () => {
        m.findPage.mockResolvedValue(pageRow(2));
        m.countBattles.mockResolvedValue(0);

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 2, battleIds: ['b1', 'foreign'] }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(400);
        expect((await json(res)).error).toBe(API_ERRORS.WORLD_LINK_FOREIGN);
    });

    it('saves owned battle ids, track ids and roll tables', async () => {
        m.countBattles.mockResolvedValue(1);
        m.countTracks.mockResolvedValue(1);
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage.mockResolvedValue(pageRow(3));

        const res = await putLocationPageHandler(
            putReq({
                expectedVersion: 2,
                battleIds: ['b1'],
                trackIds: ['t1'],
                rollTables: [{ id: 'r', title: 'R', rows: ['a'] }],
            }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.updateManyPage.mock.calls[0][0].data).toMatchObject({
            battleIds: ['b1'],
            trackIds: ['t1'],
        });
    });

    it('rejects a malformed body with 400', async () => {
        const res = await putLocationPageHandler(
            putReq({ lore: doc('x') }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(400);
    });

    it('404/403s another campaign marker', async () => {
        m.ownedMarker.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 0 }),
            'c1',
            'k9'
        );

        expect(res.status).toBe(403);
    });
});

const mapRow = (markers: ReturnType<typeof markerRow>[]) => ({
    ...markerRow().map,
    parentMarker: null,
    markers: markers.map(({ map: _map, ...rest }) => rest),
});

const zoneScenario = () => {
    const zone = markerRow({ zone: true, name: 'Old Town' });

    m.findMarker.mockResolvedValue({
        ...zone,
        childMap: { id: 'mapSecret', name: 'Hidden Depths' },
    });
    m.findMap.mockResolvedValue(
        mapRow([
            zone,
            markerRow({ id: 'seen', name: 'Public Inn', x: 0.4, y: 0.4 }),
            markerRow({
                id: 'hid',
                name: 'Secret Cellar',
                x: 0.5,
                y: 0.5,
                layerId: 'l1',
            }),
            markerRow({ id: 'far', name: 'Far Tower', x: 0.95, y: 0.95 }),
        ])
    );
    m.layers.mockResolvedValue([{ id: 'l1', visibility: 'dm', heroIds: [] }]);
    m.findQuests.mockResolvedValue([
        { id: 'qv', title: 'Open Quest', status: 'active', visible: true },
        { id: 'qh', title: 'Hidden Quest', status: 'active', visible: false },
    ]);
    m.findPins.mockResolvedValue([
        {
            id: 'e1',
            name: 'Orc Pin',
            icon: null,
            mapId: 'map1',
            x: 0.5,
            y: 0.5,
        },
    ]);
    m.queryRaw.mockResolvedValue([
        {
            pageId: 'pg1',
            title: 'Scene One',
            facts: {
                sections: [
                    {
                        id: 's1',
                        title: 'S',
                        played: false,
                        refs: [
                            {
                                type: 'marker',
                                id: 'k1',
                                label: 'Old Town',
                                count: 1,
                                secret: false,
                            },
                        ],
                    },
                    { id: 's2', title: 'T', played: false, refs: [] },
                ],
            },
        },
    ]);
};

describe('GET location page collected', () => {
    it('gives a player only what the map shows them and no DM-only keys', async () => {
        zoneScenario();
        m.access.mockResolvedValue({ isDM: false, userId: 'u2' });
        m.findPage.mockResolvedValue(pageRow());

        const res = await getLocationPageHandler('c1', 'k1');

        const body = await json(res);

        const text = JSON.stringify(body);

        expect(res.status).toBe(200);
        expect(body.collected.markers.map((x: { id: string }) => x.id)).toEqual(
            ['seen']
        );
        expect(body.collected.quests.map((q: { id: string }) => q.id)).toEqual([
            'qv',
        ]);
        expect(body.collected.childMap).toBeNull();

        for (const banned of [
            'Secret Cellar',
            '"hid"',
            'Hidden Quest',
            'Hidden Depths',
            'Far Tower',
            'enemies',
            'scenes',
            'battleIds',
            'trackIds',
            'rollTables',
            'dmNote',
            'DM-SECRET',
            'LEAK',
            '"secret"',
        ])
            expect(text).not.toContain(banned);

        expect(m.findPins).not.toHaveBeenCalled();
        expect(m.queryRaw).not.toHaveBeenCalled();
    });

    it('gives the DM markers, quests, enemies and scenes', async () => {
        zoneScenario();
        m.access.mockResolvedValue({ isDM: true, userId: 'u1' });
        m.findPage.mockResolvedValue(pageRow());

        const { collected } = await json(
            await getLocationPageHandler('c1', 'k1')
        );

        expect(collected.markers.map((x: { id: string }) => x.id)).toEqual([
            'seen',
            'hid',
        ]);
        expect(collected.quests).toHaveLength(2);
        expect(collected.enemies).toEqual([
            { id: 'e1', name: 'Orc Pin', icon: null },
        ]);
        expect(collected.scenes).toEqual([
            { pageId: 'pg1', title: 'Scene One', sectionIds: ['s1'] },
        ]);
        expect(collected.childMap).toEqual({
            id: 'mapSecret',
            name: 'Hidden Depths',
        });
    });

    it('skips the map markers query for a point marker', async () => {
        m.access.mockResolvedValue({ isDM: true, userId: 'u1' });
        m.findPage.mockResolvedValue(pageRow());

        const { collected } = await json(
            await getLocationPageHandler('c1', 'k1')
        );

        expect(collected.markers).toEqual([]);
        expect(m.findMap).not.toHaveBeenCalled();
    });
});

describe('PUT location page gallery', () => {
    beforeEach(() => {
        m.dm.mockResolvedValue({ isDM: true, userId: 'u1' });
    });

    it('rejects a gallery url outside the campaign storage', async () => {
        m.ownedPath.mockReturnValue(null);

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, gallery: ['https://evil.example/a.jpg'] }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(400);
        expect(m.updateManyPage).not.toHaveBeenCalled();
    });

    it('discards a file removed from the gallery and omits collected', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 1 });
        m.findPage
            .mockResolvedValueOnce({
                ...pageRow(1),
                gallery: ['https://s/keep.jpg', 'https://s/gone.jpg'],
            })
            .mockResolvedValue({ ...pageRow(2), gallery: ['https://s/keep.jpg'] });
        m.countBanner.mockResolvedValue(0);

        const res = await putLocationPageHandler(
            putReq({ expectedVersion: 1, gallery: ['https://s/keep.jpg'] }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(200);
        expect(m.countBanner).toHaveBeenCalledWith({
            where: expect.objectContaining({
                OR: [
                    { bannerUrl: 'https://s/gone.jpg' },
                    { gallery: { array_contains: 'https://s/gone.jpg' } },
                ],
            }),
        });
        expect(m.removeFiles).toHaveBeenCalledTimes(1);
        expect(m.removeFiles).toHaveBeenCalledWith('c1', ['https://s/gone.jpg']);
        expect('collected' in (await json(res))).toBe(false);
    });

    it('still returns 409 on a stale version with facts, inside and gallery', async () => {
        m.ownedPath.mockReturnValue('c1/location/x');
        m.updateManyPage.mockResolvedValue({ count: 0 });
        m.findPage.mockResolvedValue(pageRow(7));

        const res = await putLocationPageHandler(
            putReq({
                expectedVersion: 1,
                facts: { tags: ['a'], fields: [], text: doc('f') },
                inside: doc('i'),
                gallery: ['https://s/a.jpg'],
            }),
            'c1',
            'k1'
        );

        expect(res.status).toBe(409);
        expect(m.removeFiles).not.toHaveBeenCalled();
    });
});
