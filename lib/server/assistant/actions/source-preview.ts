import 'server-only';
import { prisma } from '@/lib/db';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations';
import { previewSourceSelection } from '@/lib/server/templates/sync/apply';
import type { Actor } from '@/lib/utils/api/actor';

export type SourceSelection = {
    sourceId: string;
    items: Array<{
        scope: string;
        key: string;
        name: string;
        status: string;
        before: unknown;
        after: unknown;
    }>;
    autoAdded: unknown[];
    credits: { before: string | null; after: string | null };
};

export async function defaultSourcePreview(
    actor: Actor,
    input: unknown
): Promise<SourceSelection> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: actor.campaignId },
        select: { createdFromId: true },
    });

    if (campaign?.createdFromId) {
        // The executor already holds the target. NOWAIT prevents opposite syncs
        // from deadlocking while ensuring source writes cannot race the guard.
        await prisma.$queryRaw`SELECT id FROM campaigns WHERE id = ${campaign.createdFromId} FOR SHARE NOWAIT`;
    }

    return previewSourceSelection(
        prisma,
        actor.campaignId,
        CONTENT_OPERATIONS['source.apply'].body.parse(input),
        actor
    );
}
