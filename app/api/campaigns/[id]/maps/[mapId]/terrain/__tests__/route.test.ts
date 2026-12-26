import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ requireDM: vi.fn() }));

vi.mock('@/lib/utils/api/api-auth', () => auth);

const svc = vi.hoisted(() => ({
    getTerrain: vi.fn(),
    saveBattleTerrain: vi.fn(),
    bakeTerrain: vi.fn(),
}));

vi.mock('@/lib/server/terrain/art-service', () => svc);

const library = vi.hoisted(() => ({
    getMapMeta: vi.fn(),
    withStoredBackground: vi.fn(async (save: unknown) => save),
}));

vi.mock('@/lib/server/battle-maps/library-service', () => library);

const limits = vi.hoisted(() => ({ campaignMapMaxSide: vi.fn() }));

vi.mock('@/lib/server/battle-maps/campaign-limits', () => limits);

vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: (_c: string, url: string) =>
        url.startsWith('https://cdn/') ? url : null,
}));

import { POST } from '../bake/route';
import { GET, PUT } from '../route';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { emptyScene } from '@/lib/utils/terrain/scene';

const ctx = { params: Promise.resolve({ id: 'c1', mapId: 'm1' }) };

const scene = emptyScene('battle', { w: 320, h: 320 }, 'color', 1, 'stone');

const save = {
    name: 'M',
    map: { cols: 20, rows: 20, background: null, opacity: 1 },
    walls: [],
    bars: [],
    expectedVersion: 2,
};

const req = (method: string, body?: unknown, raw?: string) =>
    new Request('http://local/terrain', {
        method,
        headers: { 'content-type': 'application/json' },
        body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });

beforeEach(() => {
    vi.clearAllMocks();
    auth.requireDM.mockResolvedValue({ isDM: true });
    limits.campaignMapMaxSide.mockResolvedValue(MAP_LIMITS.tileMaxSide);
    library.getMapMeta.mockResolvedValue({
        campaignId: 'c1',
        version: 2,
        header: { cols: 20, rows: 20, background: null },
    });
    svc.getTerrain.mockResolvedValue({ scene: null, sceneVersion: 0 });
    svc.saveBattleTerrain.mockResolvedValue({ brief: {}, terrain: {} });
    svc.bakeTerrain.mockResolvedValue({ stale: true, record: {} });
});

describe('battle terrain routes', () => {
    it('rejects a player with 403', async () => {
        auth.requireDM.mockResolvedValueOnce(
            NextResponse.json({}, { status: 403 })
        );

        expect((await GET(req('GET'), ctx)).status).toBe(403);
    });

    it('rejects a map of another campaign', async () => {
        library.getMapMeta.mockResolvedValueOnce({ campaignId: 'other' });

        expect((await GET(req('GET'), ctx)).status).toBe(404);
        expect(svc.getTerrain).not.toHaveBeenCalled();
    });

    it('is closed without the map library, like the art route', async () => {
        limits.campaignMapMaxSide.mockResolvedValue(MAP_LIMITS.tileMaxSide - 1);

        const bake = {
            sceneVersion: 1,
            bakedUrl: 'https://cdn/b.webp',
            width: 320,
            height: 320,
        };

        const answers = [
            await GET(req('GET'), ctx),
            await PUT(
                req('PUT', { scene, expectedSceneVersion: 0, save }),
                ctx
            ),
            await POST(req('POST', bake), ctx),
        ];

        expect(answers.map((r) => r.status)).toEqual([403, 403, 403]);
        expect(svc.saveBattleTerrain).not.toHaveBeenCalled();
        expect(svc.bakeTerrain).not.toHaveBeenCalled();
    });

    it('404s a missing map', async () => {
        library.getMapMeta.mockResolvedValueOnce(null);

        expect((await GET(req('GET'), ctx)).status).toBe(404);
    });

    it('400s malformed JSON', async () => {
        expect((await PUT(req('PUT', undefined, '{nope'), ctx)).status).toBe(
            400
        );
        expect(svc.saveBattleTerrain).not.toHaveBeenCalled();
    });

    it('saves scene and map together', async () => {
        const res = await PUT(
            req('PUT', { scene, expectedSceneVersion: 0, save }),
            ctx
        );

        expect(res.status).toBe(200);
        expect(svc.saveBattleTerrain).toHaveBeenCalledWith(
            'm1',
            expect.objectContaining({ expectedSceneVersion: 0 })
        );
    });

    it('saves a 100x100 map that is 40% shallow water', async () => {
        const water = Array.from({ length: 4000 }, (_, i) => [
            `${i % 100}:${Math.floor(i / 100)}`,
            { kind: 'difficult', origin: 'art', difficult: true },
        ]);

        const body = {
            scene: emptyScene(
                'battle',
                { w: 1600, h: 1600 },
                'color',
                1,
                'stone'
            ),
            expectedSceneVersion: 0,
            save: {
                ...save,
                map: {
                    ...save.map,
                    cols: 100,
                    rows: 100,
                    terrain: Object.fromEntries(water),
                },
            },
        };

        expect((await PUT(req('PUT', body), ctx)).status).toBe(200);
    });

    it('stores the background and rejects a grid change like the art route', async () => {
        await PUT(req('PUT', { scene, expectedSceneVersion: 0, save }), ctx);

        expect(library.withStoredBackground).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'M' }),
            'c1',
            null
        );

        const res = await PUT(
            req('PUT', {
                scene,
                expectedSceneVersion: 0,
                save: { ...save, map: { ...save.map, gridType: 'hex' } },
            }),
            ctx
        );

        expect(res.status).toBe(400);
        expect(svc.saveBattleTerrain).toHaveBeenCalledTimes(1);
    });

    it('maps a service 409 to the response', async () => {
        const { ContentError } = await import('@/lib/server/content/errors');

        svc.saveBattleTerrain.mockRejectedValueOnce(
            new ContentError('errors.terrainConflict', 409)
        );

        const res = await PUT(
            req('PUT', { scene, expectedSceneVersion: 0, save }),
            ctx
        );

        expect(res.status).toBe(409);
    });

    it('bake passes through the stale flag and rejects foreign urls', async () => {
        const body = {
            sceneVersion: 1,
            bakedUrl: 'https://cdn/b.webp',
            width: 320,
            height: 320,
        };

        const ok = await POST(req('POST', body), ctx);

        expect((await ok.json()).stale).toBe(true);

        const bad = await POST(
            req('POST', { ...body, bakedUrl: 'https://evil/b.webp' }),
            ctx
        );

        expect(bad.status).toBe(400);

        const foreignAnim = await POST(
            req('POST', { ...body, animUrl: 'https://evil/a.png' }),
            ctx
        );

        expect(foreignAnim.status).toBe(400);
    });
});
