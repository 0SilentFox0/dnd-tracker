import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_PLAYLISTS_PER_CAMPAIGN } from '@/lib/constants/media/music';
import { prisma } from '@/lib/db';
import {
    createTrackPlaylistSchema,
    renameTrackPlaylistSchema,
    setTrackPlaylistItemsSchema,
} from '@/lib/schemas/campaign/music';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import type { TrackPlaylist } from '@/types/media/audio';

const PLAYLIST_INCLUDE = {
    items: { select: { trackId: true }, orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.CampaignTrackPlaylistInclude;

type PlaylistRow = Prisma.CampaignTrackPlaylistGetPayload<{
    include: typeof PLAYLIST_INCLUDE;
}>;

export const toTrackPlaylist = (row: PlaylistRow): TrackPlaylist => ({
    id: row.id,
    name: row.name,
    sortOrder: row.sortOrder,
    trackIds: row.items.map((item) => item.trackId),
});

const ownedPlaylist = (campaignId: string, playlistId: string) =>
    loadOwned(
        prisma.campaignTrackPlaylist.findUnique({
            where: { id: playlistId },
            select: { id: true, campaignId: true },
        }),
        campaignId,
        API_ERRORS.PLAYLIST_NOT_FOUND
    );

const readPlaylist = async (id: string) =>
    toTrackPlaylist(
        await prisma.campaignTrackPlaylist.findUniqueOrThrow({
            where: { id },
            include: PLAYLIST_INCLUDE,
        })
    );

export function listPlaylistsHandler(campaignId: string) {
    return withDM(campaignId, 'list track playlists', async () => {
        const rows = await prisma.campaignTrackPlaylist.findMany({
            where: { campaignId },
            include: PLAYLIST_INCLUDE,
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        });

        return NextResponse.json(rows.map(toTrackPlaylist));
    });
}

export function createPlaylistHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'create track playlist', async () => {
        const body = await parseBody(createTrackPlaylistSchema, req);

        if (body instanceof NextResponse) return body;

        const row = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`track-playlists:${campaignId}`}))`;

            const [count, last] = await Promise.all([
                tx.campaignTrackPlaylist.count({ where: { campaignId } }),
                tx.campaignTrackPlaylist.aggregate({
                    where: { campaignId },
                    _max: { sortOrder: true },
                }),
            ]);

            if (count >= MAX_PLAYLISTS_PER_CAMPAIGN) return null;

            return tx.campaignTrackPlaylist.create({
                data: {
                    campaignId,
                    name: body.name,
                    sortOrder: (last._max.sortOrder ?? -1) + 1,
                },
                include: PLAYLIST_INCLUDE,
            });
        });

        if (!row) return errorResponse(API_ERRORS.PLAYLIST_LIMIT, 400);

        return NextResponse.json(toTrackPlaylist(row), { status: 201 });
    });
}

export function renamePlaylistHandler(
    req: Request,
    campaignId: string,
    playlistId: string
) {
    return withDM(campaignId, 'rename track playlist', async () => {
        const body = await parseBody(renameTrackPlaylistSchema, req);

        if (body instanceof NextResponse) return body;

        const owned = await ownedPlaylist(campaignId, playlistId);

        if (owned instanceof NextResponse) return owned;

        await prisma.campaignTrackPlaylist.update({
            where: { id: playlistId },
            data: { name: body.name },
        });

        return NextResponse.json(await readPlaylist(playlistId));
    });
}

export function deletePlaylistHandler(campaignId: string, playlistId: string) {
    return withDM(campaignId, 'delete track playlist', async () => {
        const owned = await ownedPlaylist(campaignId, playlistId);

        if (owned instanceof NextResponse) return owned;

        await prisma.campaignTrackPlaylist.delete({
            where: { id: playlistId },
        });

        return NextResponse.json({ ok: true });
    });
}

export function setPlaylistItemsHandler(
    req: Request,
    campaignId: string,
    playlistId: string
) {
    return withDM(campaignId, 'set track playlist items', async () => {
        const body = await parseBody(setTrackPlaylistItemsSchema, req);

        if (body instanceof NextResponse) return body;

        const owned = await ownedPlaylist(campaignId, playlistId);

        if (owned instanceof NextResponse) return owned;

        const known = await prisma.campaignTrack.count({
            where: { campaignId, id: { in: body.trackIds } },
        });

        if (known !== body.trackIds.length)
            return errorResponse(API_ERRORS.TRACK_NOT_FOUND, 404);

        await prisma.$transaction([
            prisma.campaignTrackPlaylistItem.deleteMany({
                where: { playlistId },
            }),
            prisma.campaignTrackPlaylistItem.createMany({
                data: body.trackIds.map((trackId, sortOrder) => ({
                    playlistId,
                    trackId,
                    sortOrder,
                })),
            }),
        ]);

        return NextResponse.json(await readPlaylist(playlistId));
    });
}
