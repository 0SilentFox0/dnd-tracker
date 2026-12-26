import type { PrismaClient } from '@prisma/client';

import type { resolveCoverForPersistence } from '@/lib/supabase/storage/campaign-cover-storage';

export interface CoverMove {
    id: string;
    characters: number;
    outcome: 'found' | 'moved' | 'changed' | 'failed';
    reason?: string;
}

/** Covers kept in the row as data URLs, moved to storage; one row in memory at a time. */
export async function moveCampaignCovers(
    db: Pick<PrismaClient, 'campaign'>,
    upload: typeof resolveCoverForPersistence,
    apply: boolean
): Promise<CoverMove[]> {
    const rows = await db.campaign.findMany({
        where: { coverImage: { startsWith: 'data:' } },
        select: { id: true },
    });

    const moves: CoverMove[] = [];

    for (const { id } of rows) {
        const row = await db.campaign.findUnique({
            where: { id },
            select: { coverImage: true },
        });

        const cover = row?.coverImage;

        if (!cover?.startsWith('data:')) continue;

        const move = { id, characters: cover.length };

        if (!apply) {
            moves.push({ ...move, outcome: 'found' });
            continue;
        }

        const stored = await upload(cover, id);

        if (!stored.ok) {
            moves.push({ ...move, outcome: 'failed', reason: stored.message });
            continue;
        }

        // a cover changed meanwhile stays as it is
        const { count } = await db.campaign.updateMany({
            where: { id, coverImage: cover },
            data: { coverImage: stored.value },
        });

        moves.push({ ...move, outcome: count ? 'moved' : 'changed' });
    }

    return moves;
}
