import 'server-only';
import {
    ArmorModifierType,
    ArtifactModifierType,
    ItemModifierType,
} from '@/lib/constants/content/artifacts';
import { prisma } from '@/lib/db';
import { embedRows } from '@/lib/server/content/embeds';
import { abilitySummary } from '@/lib/utils/abilities/summary';
import { artifactListRow } from '@/lib/utils/artifacts/list-row';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import type {
    ArtifactListItem,
    ArtifactListRow,
    ArtifactModifierRecord,
} from '@/types/content/artifacts';

/** What `itemStatsFromRow`, `fitsSecondHand` and `matchesAppliesTo` read from a list row. */
const LIST_MODIFIER_TYPES: ReadonlySet<unknown> = new Set([
    ItemModifierType.STATS,
    ArtifactModifierType.TRAITS,
    ArtifactModifierType.ATTACK_TYPE,
    ...Object.values(ArmorModifierType),
]);

function listModifiers(raw: unknown): { modifiers?: ArtifactModifierRecord[] } {
    const kept = (Array.isArray(raw) ? raw : []).flatMap((m) =>
        isRecord(m) && LIST_MODIFIER_TYPES.has(m.type) && m.value != null
            ? [{ type: String(m.type), value: String(m.value) }]
            : []
    );

    return kept.length > 0 ? { modifiers: kept } : {};
}

function itemKindBadge(row: { modifiers?: unknown }) {
    const stats = itemStatsFromRow(row);

    if (stats?.property) return { itemKind: 'property' as const };

    return stats?.unique === false ? { itemKind: 'gear' as const } : {};
}

/** `abilities` go out as a summary and `modifiers` reduced; the whole record is `GET …/artifacts/[id]`. */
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
        ...listModifiers(modifiers),
        abilitySummary: abilitySummary('artifact', { id: row.id, abilities }),
    }));
}

export async function readArtifactRows(
    campaignId: string
): Promise<ArtifactListRow[]> {
    const items = await readArtifactsList(campaignId);

    return items.map(artifactListRow);
}
