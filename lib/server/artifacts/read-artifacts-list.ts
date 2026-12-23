import 'server-only';
import { prisma } from '@/lib/db';
import { embedRows } from '@/lib/server/content/embeds';
import { abilitySummary } from '@/lib/utils/abilities/summary';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import type { ArtifactListItem } from '@/types/artifacts';

function itemKindBadge(row: { modifiers?: unknown }) {
    const stats = itemStatsFromRow(row);

    if (stats?.property) return { itemKind: 'property' as const };

    return stats?.unique === false ? { itemKind: 'gear' as const } : {};
}

/** `abilities` and `modifiers` are read for the summary and the badge only; the whole record is `GET …/artifacts/[id]`. */
export async function readArtifactsList(
    campaignId: string
): Promise<ArtifactListItem[]> {
    const rows = await prisma.artifact.findMany({
        where: { campaignId },
        select: {
            id: true,
            name: true,
            slot: true,
            icon: true,
            setId: true,
            rarity: true,
            description: true,
            abilities: true,
            modifiers: true,
        },
        orderBy: { createdAt: 'desc' },
    });

    const embedded = await embedRows('artifacts', campaignId, rows, true);

    return embedded.map(({ abilities, modifiers, ...row }) => ({
        ...row,
        ...itemKindBadge({ modifiers }),
        abilitySummary: abilitySummary('artifact', { id: row.id, abilities }),
    }));
}
