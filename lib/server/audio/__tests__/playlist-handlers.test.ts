import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    dm: vi.fn(),
    playlist: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        count: vi.fn(),
        aggregate: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    },
    item: { deleteMany: vi.fn(), createMany: vi.fn() },
    trackCount: vi.fn(),
    transaction: vi.fn(),
    executeRaw: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        campaignTrackPlaylist: mocks.playlist,
        campaignTrackPlaylistItem: mocks.item,
        campaignTrack: { count: mocks.trackCount },
        $transaction: mocks.transaction,
        $executeRaw: mocks.executeRaw,
    },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: vi.fn(),
    requireDM: mocks.dm,
}));
import {
    createPlaylistHandler,
    deletePlaylistHandler,
    listPlaylistsHandler,
    renamePlaylistHandler,
    setPlaylistItemsHandler,
} from '@/lib/server/audio/playlist-handlers';

const request = (body: unknown) =>
    new Request('http://localhost', {
        method: 'POST',
        body: JSON.stringify(body),
    });

const row = (trackIds: string[] = []) => ({
    id: 'p1',
    name: 'Tavern',
    sortOrder: 0,
    items: trackIds.map((trackId) => ({ trackId })),
});

const json = async (res: Response) => ({
    status: res.status,
    body: await res.json(),
});

beforeEach(() => {
    vi.resetAllMocks();
    mocks.dm.mockResolvedValue({ userId: 'dm', isDM: true });
    mocks.transaction.mockImplementation(async (arg: unknown) =>
        typeof arg === 'function'
            ? (arg as (tx: unknown) => unknown)({
                  campaignTrackPlaylist: mocks.playlist,
                  $executeRaw: mocks.executeRaw,
              })
            : []
    );
});

describe('track playlist routes', () => {
    it('rejects non-DM callers on every handler', async () => {
        mocks.dm.mockResolvedValue(
            NextResponse.json({ error: 'forbidden' }, { status: 403 })
        );

        const results = await Promise.all([
            listPlaylistsHandler('c1'),
            createPlaylistHandler(request({ name: 'x' }), 'c1'),
            renamePlaylistHandler(request({ name: 'x' }), 'c1', 'p1'),
            deletePlaylistHandler('c1', 'p1'),
            setPlaylistItemsHandler(request({ trackIds: [] }), 'c1', 'p1'),
        ]);

        expect(results.map((r) => r.status)).toEqual([403, 403, 403, 403, 403]);
        expect(mocks.playlist.findMany).not.toHaveBeenCalled();
    });

    it('lists playlists with ordered track ids', async () => {
        mocks.playlist.findMany.mockResolvedValue([row(['t2', 't1'])]);

        const { status, body } = await json(await listPlaylistsHandler('c1'));

        expect(status).toBe(200);
        expect(body).toEqual([
            { id: 'p1', name: 'Tavern', sortOrder: 0, trackIds: ['t2', 't1'] },
        ]);
        expect(mocks.playlist.findMany).toHaveBeenCalledWith(
            expect.objectContaining({ where: { campaignId: 'c1' } })
        );
    });

    it('creates a playlist at the end and validates the name', async () => {
        mocks.playlist.count.mockResolvedValue(1);
        mocks.playlist.aggregate.mockResolvedValue({ _max: { sortOrder: 4 } });
        mocks.playlist.create.mockResolvedValue({ ...row(), sortOrder: 5 });

        const ok = await json(
            await createPlaylistHandler(request({ name: ' Tavern ' }), 'c1')
        );

        expect(ok.status).toBe(201);
        expect(mocks.playlist.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { campaignId: 'c1', name: 'Tavern', sortOrder: 5 },
            })
        );

        const bad = await createPlaylistHandler(request({ name: '  ' }), 'c1');

        expect(bad.status).toBe(400);
    });

    it('answers 404 for an unknown playlist and 403 for another campaign', async () => {
        mocks.playlist.findUnique.mockResolvedValueOnce(null);

        expect(
            (await deletePlaylistHandler('c1', 'missing')).status
        ).toBe(404);

        mocks.playlist.findUnique.mockResolvedValueOnce({
            id: 'p1',
            campaignId: 'other',
        });

        expect(
            (
                await renamePlaylistHandler(request({ name: 'x' }), 'c1', 'p1')
            ).status
        ).toBe(403);
        expect(mocks.playlist.update).not.toHaveBeenCalled();
        expect(mocks.playlist.delete).not.toHaveBeenCalled();
    });

    it('renames and deletes an owned playlist', async () => {
        mocks.playlist.findUnique.mockResolvedValue({
            id: 'p1',
            campaignId: 'c1',
        });
        mocks.playlist.findUniqueOrThrow.mockResolvedValue({
            ...row(),
            name: 'New',
        });

        const renamed = await json(
            await renamePlaylistHandler(request({ name: 'New' }), 'c1', 'p1')
        );

        expect(renamed.body.name).toBe('New');
        expect(mocks.playlist.update).toHaveBeenCalledWith({
            where: { id: 'p1' },
            data: { name: 'New' },
        });

        expect((await deletePlaylistHandler('c1', 'p1')).status).toBe(200);
        expect(mocks.playlist.delete).toHaveBeenCalledWith({
            where: { id: 'p1' },
        });
    });

    it('replaces items in the given order', async () => {
        mocks.playlist.findUnique.mockResolvedValue({
            id: 'p1',
            campaignId: 'c1',
        });
        mocks.trackCount.mockResolvedValue(3);
        mocks.playlist.findUniqueOrThrow.mockResolvedValue(
            row(['b', 'c', 'a'])
        );

        const { status, body } = await json(
            await setPlaylistItemsHandler(
                request({ trackIds: ['b', 'c', 'a'] }),
                'c1',
                'p1'
            )
        );

        expect(status).toBe(200);
        expect(body.trackIds).toEqual(['b', 'c', 'a']);
        expect(mocks.item.createMany).toHaveBeenCalledWith({
            data: [
                { playlistId: 'p1', trackId: 'b', sortOrder: 0 },
                { playlistId: 'p1', trackId: 'c', sortOrder: 1 },
                { playlistId: 'p1', trackId: 'a', sortOrder: 2 },
            ],
        });
        expect(mocks.trackCount).toHaveBeenCalledWith({
            where: { campaignId: 'c1', id: { in: ['b', 'c', 'a'] } },
        });
    });

    it('rejects tracks of another campaign and duplicates', async () => {
        mocks.playlist.findUnique.mockResolvedValue({
            id: 'p1',
            campaignId: 'c1',
        });
        mocks.trackCount.mockResolvedValue(1);

        const foreign = await setPlaylistItemsHandler(
            request({ trackIds: ['mine', 'foreign'] }),
            'c1',
            'p1'
        );

        expect(foreign.status).toBe(404);
        expect(mocks.transaction).not.toHaveBeenCalled();

        const duplicate = await setPlaylistItemsHandler(
            request({ trackIds: ['a', 'a'] }),
            'c1',
            'p1'
        );

        expect(duplicate.status).toBe(400);
    });

    it('stores public (base) track ids of a layered campaign verbatim', async () => {
        mocks.playlist.findUnique.mockResolvedValue({
            id: 'p1',
            campaignId: 'c1',
        });
        mocks.trackCount.mockResolvedValue(1);
        mocks.playlist.findUniqueOrThrow.mockResolvedValue(row(['base-id']));

        const { status } = await json(
            await setPlaylistItemsHandler(
                request({ trackIds: ['base-id'] }),
                'c1',
                'p1'
            )
        );

        expect(status).toBe(200);
        expect(mocks.item.createMany).toHaveBeenCalledWith({
            data: [{ playlistId: 'p1', trackId: 'base-id', sortOrder: 0 }],
        });
    });

    it('answers 400 at the playlist limit', async () => {
        mocks.playlist.count.mockResolvedValue(1000);
        mocks.playlist.aggregate.mockResolvedValue({ _max: { sortOrder: 0 } });

        const res = await createPlaylistHandler(request({ name: 'x' }), 'c1');

        expect(res.status).toBe(400);
        expect(mocks.playlist.create).not.toHaveBeenCalled();
    });
});
