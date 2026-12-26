import type { Artifact } from '@prisma/client';

import { readAbilities } from '@/lib/utils/abilities/read';
import { armorStatsFromRow } from '@/lib/utils/artifacts/armor-stats';
import { weaponStatsFromRow } from '@/lib/utils/artifacts/weapon-stats';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import type { ArtifactData } from '@/types/content/artifacts';

export function toArtifactData(row: Artifact): ArtifactData {
    const { abilities, issues } = readAbilities('artifact', row);

    return {
        id: row.id,
        name: row.name,
        description: row.description,
        rarity: row.rarity,
        slot: row.slot,
        icon: row.icon,
        setId: row.setId,
        abilities,
        abilityIssues: issues,
        weapon: weaponStatsFromRow(row),
        armor: armorStatsFromRow(row),
        item: itemStatsFromRow(row),
        systemStats: row.systemStats,
    } satisfies Record<keyof ArtifactData, unknown>;
}
