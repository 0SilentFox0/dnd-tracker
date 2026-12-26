import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));

vi.mock('@/lib/utils/api/api-auth', () => auth);

const service = vi.hoisted(() => ({
    getTileChunks: vi.fn(),
    patchTileChunks: vi.fn(),
}));

vi.mock('@/lib/server/battle-maps/tiles-service', () => service);

const playerTiles = vi.hoisted(() => ({ getPlayerTiles: vi.fn() }));

vi.mock('@/lib/server/battle-maps/player-tiles', () => playerTiles);

const library = vi.hoisted(() => ({
    getMapMeta: vi.fn(),
}));

vi.mock('@/lib/server/battle-maps/library-service', () => library);

const limits = vi.hoisted(() => ({ campaignMapMaxSide: vi.fn() }));

vi.mock('@/lib/server/battle-maps/campaign-limits', () => limits);

const access = vi.hoisted(() => ({ resolveMapReadVersion: vi.fn() }));

vi.mock('@/lib/server/battle-maps/player-access', () => access);

import { GET, PUT } from '../route';

import { ContentError } from '@/lib/server/content/errors';

const SAVE_ID = 'b3b0c6de-6a0c-4c1f-9d6e-0f3f7f1f0a01';

const ctx = { params: Promise.resolve({ id: 'c1', mapId: 'm1' }) };

const meta = { campaignId: 'c1', version: 2, cols: 20, rows: 20 };

const request = (method: string, body?: unknown, query = '') =>
    new Request(`http://local/maps/m1/tiles${query}`, {
        method,
        headers:
            body === undefined
                ? undefined
                : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

beforeEach(() => {
    vi.clearAllMocks();
    auth.requireDM.mockResolvedValue({ isDM: true });
    auth.requireCampaignAccess.mockResolvedValue({ isDM: false });
    library.getMapMeta.mockResolvedValue(meta);
    access.resolveMapReadVersion.mockResolvedValue({
        version: 2,
        battleIds: ['b1'],
    });
    playerTiles.getPlayerTiles.mockResolvedValue({ version: 2, chunks: {} });
    limits.campaignMapMaxSide.mockResolvedValue(200);
    service.getTileChunks.mockResolvedValue({ ground: {} });
    service.patchTileChunks.mockResolvedValue(3);
});

describe('tile chunk API', () => {
    it('gives a player only what the fog of their battles leaves open', async () => {
        const response = await GET(request('GET'), ctx);

        expect(await response.json()).toEqual({ version: 2, chunks: {} });
        expect(playerTiles.getPlayerTiles).toHaveBeenCalledWith('m1', 2, [
            'b1',
        ]);
        expect(service.getTileChunks).not.toHaveBeenCalled();
    });

    it('reads all the tiles of the current version for the DM', async () => {
        auth.requireCampaignAccess.mockResolvedValueOnce({ isDM: true });
        access.resolveMapReadVersion.mockResolvedValueOnce({
            version: undefined,
            battleIds: [],
        });

        const response = await GET(request('GET'), ctx);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            version: 2,
            chunks: { ground: {} },
        });
        expect(service.getTileChunks).toHaveBeenCalledWith('m1', 2);
    });

    it('hides tile chunks from a player without a battle on the map', async () => {
        access.resolveMapReadVersion.mockResolvedValueOnce(
            NextResponse.json({}, { status: 403 })
        );

        expect((await GET(request('GET'), ctx)).status).toBe(403);
        expect(playerTiles.getPlayerTiles).not.toHaveBeenCalled();
    });

    it('tiles of another campaign map are 404', async () => {
        library.getMapMeta.mockResolvedValueOnce({ ...meta, campaignId: 'x' });

        expect((await GET(request('GET'), ctx)).status).toBe(404);
        expect(service.getTileChunks).not.toHaveBeenCalled();
    });

    it('requires map library flag, DM access, and valid bounded patches to write', async () => {
        limits.campaignMapMaxSide.mockResolvedValueOnce(60);
        expect(
            (
                await PUT(
                    request('PUT', { expectedVersion: 2, patches: [] }),
                    ctx
                )
            ).status
        ).toBe(403);
        expect(service.patchTileChunks).not.toHaveBeenCalled();

        limits.campaignMapMaxSide.mockResolvedValue(200);

        const invalid = await PUT(
            request('PUT', {
                expectedVersion: 2,
                patches: [{ layer: 'unknown' }],
            }),
            ctx
        );

        expect(invalid.status).toBe(400);

        const ok = await PUT(
            request('PUT', {
                expectedVersion: 2,
                saveId: SAVE_ID,
                patches: [{ layer: 'objects', cx: 0, cy: 0, data: null }],
            }),
            ctx
        );

        expect(ok.status).toBe(200);
        expect(await ok.json()).toEqual({ version: 3 });
        expect(service.patchTileChunks).toHaveBeenCalledWith(
            'm1',
            2,
            [{ layer: 'objects', cx: 0, cy: 0, data: null }],
            SAVE_ID
        );
    });

    it('returns access responses and version conflicts unchanged', async () => {
        auth.requireCampaignAccess.mockResolvedValueOnce(
            NextResponse.json({}, { status: 403 })
        );
        expect((await GET(request('GET'), ctx)).status).toBe(403);

        service.patchTileChunks.mockRejectedValueOnce(
            new ContentError('errors.battleMapConflict', 409)
        );

        const response = await PUT(
            request('PUT', {
                expectedVersion: 2,
                patches: [{ layer: 'objects', cx: 0, cy: 0, data: null }],
            }),
            ctx
        );

        expect(response.status).toBe(409);
    });
});
