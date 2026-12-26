import 'server-only';
import { prisma } from '@/lib/db';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { previewSourceSelection } from '@/lib/server/templates/sync/apply';
import { addedLinks } from '@/lib/utils/ai/external-links';
import type { Actor } from '@/lib/utils/api/access/actor';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

export type SourceSelection = {
    sourceId: string;
    items: Array<{
        scope: string;
        key: string;
        name: string;
        status: string;
        sourceHash?: string | null;
        before: unknown;
        after: unknown;
        /** What the campaign shows now, when `before` is not it */
        held?: unknown;
    }>;
    autoAdded: unknown[];
    credits: { before: string | null; after: string | null };
};

/** Links the source rows bring; each row is compared with its own saved version. */
export const sourceLinks = ({ items, credits }: SourceSelection): string[] => [
    ...items.flatMap(({ before, held = before, after }) =>
        addedLinks(held, after)
    ),
    ...addedLinks(credits.before, credits.after),
];

const RULE_SCOPES = new Set(['rules', 'settings']);

export const sourceChangesRules = ({ items }: SourceSelection): boolean =>
    items.some(({ scope }) => RULE_SCOPES.has(scope));

/** The same rows of the same source version, whatever order the database returned them in. */
export const selectionDigest = ({ items, credits }: SourceSelection): string =>
    requestDigest([
        items
            .map(({ scope, key, status, sourceHash }) =>
                JSON.stringify([scope, key, status, sourceHash ?? null])
            )
            .sort(),
        credits,
    ]);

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
        input === 'safe'
            ? input
            : CONTENT_OPERATIONS['source.apply'].body.parse(input),
        actor
    );
}
