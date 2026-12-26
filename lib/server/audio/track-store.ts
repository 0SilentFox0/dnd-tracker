import type { CampaignTrack as TrackRow, Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { assertLimit, getCampaignPlan } from '@/lib/server/billing/entitlements';
import type { AudioLibraryEntry } from '@/lib/utils/audio/audio-command';
import { limitsOf } from '@/lib/utils/billing/plan';
import type { BattleAudioTrack, CampaignTrack, TrackKind } from '@/types/media/audio';

export const TRACK_ORDER = [
    { sortOrder: 'asc' as const },
    { createdAt: 'asc' as const },
];

const toBattleAudioTrack = (
    row: Pick<TrackRow, 'title' | 'kind' | 'url' | 'youtubeId' | 'durationSec'>
): BattleAudioTrack => ({
    title: row.title,
    kind: row.kind as TrackKind,
    url: row.url,
    youtubeId: row.youtubeId,
    durationSec: row.durationSec,
});

export function toCampaignTrack(row: TrackRow): CampaignTrack {
    return {
        id: row.id,
        ...toBattleAudioTrack(row),
        sortOrder: row.sortOrder,
        createdAt: row.createdAt.toISOString(),
        category: row.category,
        isFavorite: row.isFavorite,
    };
}

export async function listTracks(campaignId: string): Promise<CampaignTrack[]> {
    return (
        await prisma.campaignTrack.findMany({
            where: { campaignId },
            orderBy: TRACK_ORDER,
        })
    ).map(toCampaignTrack);
}

export async function loadAudioLibrary(
    campaignId: string
): Promise<AudioLibraryEntry[]> {
    const rows = await prisma.campaignTrack.findMany({
        where: { campaignId },
        orderBy: TRACK_ORDER,
        select: {
            id: true,
            title: true,
            kind: true,
            url: true,
            youtubeId: true,
            durationSec: true,
        },
    });

    return rows.map((row) => ({ id: row.id, track: toBattleAudioTrack(row) }));
}

export async function freeTrackSlots(
    campaignId: string,
    db: Pick<Prisma.TransactionClient, 'campaignTrack'> = prisma
): Promise<number> {
    const [plan, count] = await Promise.all([
        getCampaignPlan(campaignId),
        db.campaignTrack.count({ where: { campaignId } }),
    ]);

    return limitsOf(plan).tracks - count;
}

export async function assertTrackRoom(campaignId: string): Promise<void> {
    const [plan, count] = await Promise.all([
        getCampaignPlan(campaignId),
        prisma.campaignTrack.count({ where: { campaignId } }),
    ]);

    assertLimit(plan, 'tracks', count);
}
