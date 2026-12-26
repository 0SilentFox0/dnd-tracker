import { beforeEach, describe, expect, it, vi } from 'vitest';

import { viewHandler } from '../view-handlers';

const mocks = vi.hoisted(() => ({
    access: vi.fn(),
    listMaps: vi.fn(),
    detail: vi.fn(),
    heroes: vi.fn(),
    positions: vi.fn(),
    reveals: vi.fn(),
    show: vi.fn(),
    notes: vi.fn(),
    layers: vi.fn(),
    art: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldPosition: { findMany: mocks.positions },
        worldReveal: { findMany: mocks.reveals },
        campaignShow: { findUnique: mocks.show },
        worldNote: { findMany: mocks.notes },
        terrainArt: { findUnique: mocks.art },
        worldLocationPage: { findMany: async () => [] },
    },
}));
vi.mock('@/lib/server/world/map/store', () => ({
    listWorldMaps: mocks.listMaps,
    readWorldMapDetail: mocks.detail,
}));
vi.mock('@/lib/server/world/map/layer-store', () => ({
    listLayerInputs: mocks.layers,
}));
vi.mock('@/lib/server/world/travel/store', () => ({
    activePlayerHeroes: mocks.heroes,
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: mocks.access,
}));

const root = {
    id: 'root',
    name: 'Root',
    parentMarkerId: null,
    parentMapId: null,
    imageUrl: '/root.svg',
    width: 100,
    height: 100,
    fogEnabled: false,
    revealRadius: 0.1,
    entryX: 0.5,
    entryY: 0.5,
    updatedAt: '',
};

const child = {
    id: 'child',
    name: 'Child',
    parentMarkerId: 'marker',
    parentMapId: 'root',
    imageUrl: '/child.svg',
    width: 100,
    height: 100,
    fogEnabled: false,
    revealRadius: 0.1,
    entryX: 0.5,
    entryY: 0.5,
    updatedAt: '',
};

describe('world view asParty', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.listMaps.mockResolvedValue([root, child]);
        mocks.positions.mockResolvedValue([]);
        mocks.reveals.mockResolvedValue([]);
        mocks.heroes.mockResolvedValue([
            { id: 'h1', name: 'A', avatar: null, controlledBy: null },
            { id: 'h2', name: 'B', avatar: null, controlledBy: null },
        ]);
        mocks.show.mockResolvedValue(null);
        mocks.notes.mockResolvedValue([]);
        mocks.layers.mockResolvedValue([]);
        mocks.art.mockResolvedValue(null);
        mocks.detail.mockResolvedValue({ map: root, markers: [] });
    });

    const call = () =>
        viewHandler(
            new Request(
                'http://localhost/api/campaigns/c/world/view?mapId=root&asParty=1'
            ),
            'c'
        );

    it('builds one view from the reveals of every active hero for the DM', async () => {
        mocks.access.mockResolvedValue({
            userId: 'u1',
            isDM: true,
        });

        const response = await call();

        expect(response.status).toBe(200);
        expect(mocks.heroes).toHaveBeenCalledWith('c', {});
        expect(mocks.reveals).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { characterId: { in: ['h1', 'h2'] } },
            })
        );
    });

    it('adds only the public animUrl of the map terrain art', async () => {
        mocks.access.mockResolvedValue({ userId: 'u1', isDM: true });
        mocks.art.mockResolvedValue({ animUrl: 'https://x/anim.webp', bakedUrl: '/root.svg' });

        const body = await (await call()).json();

        expect(body.map.animUrl).toBe('https://x/anim.webp');
        expect(mocks.art).toHaveBeenCalledWith({
            where: { worldMapId: 'root' },
            select: { animUrl: true, bakedUrl: true },
        });
    });

    it('omits animUrl once the map image was replaced after the bake', async () => {
        mocks.access.mockResolvedValue({ userId: 'u1', isDM: true });
        mocks.art.mockResolvedValue({ animUrl: 'https://x/anim.webp', bakedUrl: '/older-bake.webp' });

        const body = await (await call()).json();

        expect(body.map.animUrl).toBeUndefined();
    });

    it('omits animUrl without terrain art', async () => {
        mocks.access.mockResolvedValue({ userId: 'u1', isDM: true });

        const body = await (await call()).json();

        expect(body.map.animUrl).toBeUndefined();
    });

    it('is DM only', async () => {
        mocks.access.mockResolvedValue({
            userId: 'u1',
            isDM: false,
        });

        expect((await call()).status).toBe(403);
    });
});

describe('world view revalidation', () => {
    const call = (etag?: string | null) =>
        viewHandler(
            new Request('http://localhost/api/campaigns/c/world/view?mapId=root', {
                headers: etag ? { 'if-none-match': etag } : {},
            }),
            'c'
        );

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.access.mockResolvedValue({ userId: 'u1', isDM: false });
        mocks.heroes.mockResolvedValue([]);
        mocks.listMaps.mockResolvedValue([root]);
        mocks.positions.mockResolvedValue([]);
        mocks.reveals.mockResolvedValue([]);
        mocks.show.mockResolvedValue(null);
        mocks.notes.mockResolvedValue([]);
        mocks.layers.mockResolvedValue([]);
        mocks.art.mockResolvedValue(null);
        mocks.detail.mockResolvedValue({ map: root, markers: [] });
    });

    it('an unchanged view is a 304 without a body, a changed one comes whole', async () => {
        const etag = (await call()).headers.get('etag');

        const same = await call(etag);

        expect(same.status).toBe(304);
        expect(await same.text()).toBe('');
        expect(same.headers.get('cache-control')).toContain('private');

        mocks.detail.mockResolvedValue({
            map: { ...root, name: 'New' },
            markers: [],
        });

        expect((await call(etag)).status).toBe(200);
    });

    it('the tag of one user does not fit another', async () => {
        const etag = (await call()).headers.get('etag');

        mocks.access.mockResolvedValue({ userId: 'u2', isDM: false });

        expect((await call(etag)).status).toBe(200);
    });
});

describe('world view layers', () => {
    const marker = {
        id: 'mk-secret-id',
        mapId: 'root',
        kind: 'point',
        x: 0.5,
        y: 0.5,
        polygon: null,
        name: 'Hidden vault',
        icon: null,
        color: null,
        dmNote: null,
        description: null,
        alwaysVisible: false,
        sortOrder: 0,
        childMapId: null,
        labelMode: null,
        fillOpacity: null,
        layerId: 'l1',
    };

    const heroesLayer = {
        id: 'l1',
        name: 'Secret layer name',
        color: null,
        visibility: 'heroes',
        heroIds: ['h2'],
        imageUrl: '/secret-layer.webp',
        rect: { x: 0, y: 0, w: 1, h: 1 },
        opacity: 1,
        icon: null,
        zoneOpacity: null,
        zoneLabels: 'auto',
    };

    const call = (query = '') =>
        viewHandler(
            new Request(
                `http://localhost/api/campaigns/c/world/view?mapId=root${query}`
            ),
            'c'
        );

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.listMaps.mockResolvedValue([root]);
        mocks.positions.mockResolvedValue([]);
        mocks.reveals.mockResolvedValue([]);
        mocks.show.mockResolvedValue(null);
        mocks.notes.mockResolvedValue([]);
        mocks.detail.mockResolvedValue({ map: root, markers: [marker] });
        mocks.layers.mockResolvedValue([heroesLayer]);
        mocks.art.mockResolvedValue(null);
    });

    it('a player without the hero gets no layer, image url or marker id', async () => {
        mocks.access.mockResolvedValue({
            userId: 'u1',
            isDM: false,
        });
        mocks.heroes.mockResolvedValue([
            { id: 'h1', name: 'A', avatar: null, controlledBy: 'u1' },
        ]);

        const res = await call();

        const text = JSON.stringify(await res.json());

        expect(res.status).toBe(200);
        expect(mocks.layers).toHaveBeenCalledWith('root');
        expect(text).not.toContain('Secret layer name');
        expect(text).not.toContain('secret-layer.webp');
        expect(text).not.toContain('mk-secret-id');
    });

    it('the DM through the eyes of a hero sees what that hero sees', async () => {
        mocks.heroes.mockResolvedValue([
            { id: 'h2', name: 'B', avatar: null, controlledBy: 'u2' },
        ]);

        mocks.access.mockResolvedValue({
            userId: 'u2',
            isDM: false,
        });

        const asPlayer = await (await call()).json();

        mocks.access.mockResolvedValue({
            userId: 'dm',
            isDM: true,
        });

        const asDm = await (await call('&asHeroId=h2')).json();

        expect(asDm.markers).toEqual(asPlayer.markers);
        expect(asDm.layers).toEqual(asPlayer.layers);
        expect(asDm.layers.map((l: { id: string }) => l.id)).toEqual(['l1']);
    });
});
