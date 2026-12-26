import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ requireDM: vi.fn() }));

vi.mock('@/lib/utils/api/api-auth', () => auth);

const svc = vi.hoisted(() => ({
    getTerrain: vi.fn(),
    saveTerrain: vi.fn(),
    bakeTerrain: vi.fn(),
}));

vi.mock('@/lib/server/terrain/art-service', () => svc);

const maps = vi.hoisted(() => ({ ownedMap: vi.fn() }));

vi.mock('@/lib/server/world/map/handlers', () => maps);

vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    ownedWorldMapPath: (_c: string, url: string) =>
        url.startsWith('https://cdn/') ? url : null,
    ownedTerrainMaskPath: (_c: string, url: string) =>
        url.startsWith('https://cdn/terrain/') ? url : null,
}));

import { POST } from '../bake/route';
import { GET, PUT } from '../route';

import { errorResponse } from '@/lib/utils/api/response/api-response';
import { emptyScene } from '@/lib/utils/terrain/scene';

const ctx = { params: Promise.resolve({ id: 'c1', mapId: 'w1' }) };

const scene = emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass');

const req = (method: string, body?: unknown, raw?: string) =>
    new Request('http://local/terrain', {
        method,
        headers: { 'content-type': 'application/json' },
        body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });

beforeEach(() => {
    vi.clearAllMocks();
    auth.requireDM.mockResolvedValue({ isDM: true, userId: 'u1' });
    maps.ownedMap.mockResolvedValue({ id: 'w1', campaignId: 'c1' });
    svc.getTerrain.mockResolvedValue({ scene: null, sceneVersion: 0 });
    svc.saveTerrain.mockResolvedValue({ sceneVersion: 1 });
    svc.bakeTerrain.mockResolvedValue({ stale: true, record: {} });
});

describe('world terrain routes', () => {
    it('rejects a player with 403', async () => {
        auth.requireDM.mockResolvedValueOnce(
            NextResponse.json({}, { status: 403 })
        );

        expect((await GET(req('GET'), ctx)).status).toBe(403);
        expect(svc.getTerrain).not.toHaveBeenCalled();
    });

    it('returns the map-not-owned response (foreign campaign)', async () => {
        maps.ownedMap.mockResolvedValueOnce(errorResponse('errors.forbidden', 403));

        expect(
            (await PUT(req('PUT', { scene, expectedSceneVersion: 0 }), ctx)).status
        ).toBe(403);
        expect(svc.saveTerrain).not.toHaveBeenCalled();
    });

    it('404s a missing map', async () => {
        maps.ownedMap.mockResolvedValueOnce(errorResponse('errors.worldMapNotFound', 404));

        expect((await GET(req('GET'), ctx)).status).toBe(404);
    });

    it('400s malformed JSON', async () => {
        expect((await PUT(req('PUT', undefined, '{nope'), ctx)).status).toBe(400);
        expect(svc.saveTerrain).not.toHaveBeenCalled();
    });

    it('answers 304 for a matching ETag', async () => {
        const first = await GET(req('GET'), ctx);

        const second = await GET(
            new Request('http://local/terrain', {
                headers: { 'if-none-match': first.headers.get('ETag') as string },
            }),
            ctx
        );

        expect(second.status).toBe(304);
    });

    it('saves a scene', async () => {
        const res = await PUT(req('PUT', { scene, expectedSceneVersion: 0 }), ctx);

        expect(res.status).toBe(200);
        expect(svc.saveTerrain).toHaveBeenCalledWith(
            { worldMapId: 'w1' },
            expect.objectContaining({ expectedSceneVersion: 0 })
        );
    });

    it('accepts masks under the terrain prefix', async () => {
        const res = await PUT(
            req('PUT', {
                scene: { ...scene, masks: ['https://cdn/terrain/m.png'] },
                expectedSceneVersion: 0,
            }),
            ctx
        );

        expect(res.status).toBe(200);
    });

    it('rejects masks outside the terrain prefix', async () => {
        const res = await PUT(
            req('PUT', {
                scene: { ...scene, masks: ['https://cdn/m.png'] },
                expectedSceneVersion: 0,
            }),
            ctx
        );

        expect(res.status).toBe(400);
    });

    it('bake returns the stale flag from the service', async () => {
        const res = await POST(
            req('POST', {
                sceneVersion: 1,
                bakedUrl: 'https://cdn/b.webp',
                width: 10,
                height: 10,
            }),
            ctx
        );

        expect(res.status).toBe(200);
        expect((await res.json()).stale).toBe(true);
    });

    it('bake 400s a foreign url and bad JSON', async () => {
        const foreign = await POST(
            req('POST', {
                sceneVersion: 1,
                bakedUrl: 'https://evil/b.webp',
                width: 10,
                height: 10,
            }),
            ctx
        );

        expect(foreign.status).toBe(400);
        expect((await POST(req('POST', undefined, 'x'), ctx)).status).toBe(400);
    });
});
