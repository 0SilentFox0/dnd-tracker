import type { Prisma } from '@prisma/client';

import type { EquippedArtifactRow } from './extract-artifacts';

import {
    type ConsumableEntry,
    consumablePools,
} from '@/lib/utils/items/consumables';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import {
    consumablePoolKey,
    itemPoolKey,
    itemPools,
    spellGrantFields,
} from '@/lib/utils/items/pools';
import type { AbilityPool, SpellGrant } from '@/types/battle';

/** Spells cast from worn items and scrolls, with their charges */
export function itemSpellGrants({
    artifactRows,
    consumables,
}: {
    artifactRows: readonly EquippedArtifactRow[];
    consumables: readonly ConsumableEntry<Prisma.ArtifactGetPayload<object>>[];
}): { grants: SpellGrant[]; pools: Record<string, AbilityPool> } {
    const itemRows = [
        ...new Map(artifactRows.map(({ row }) => [row.id, row])).values(),
    ];

    const worn = itemRows.flatMap((row) => {
        const stats = itemStatsFromRow(row);

        const pool = itemPoolKey(row.id);

        return (stats?.spells ?? []).map((spell) => ({
            spellId: spell.spellId,
            key: `item:${row.id}:spell:${spell.spellId}`,
            label: row.name,
            ...(stats?.charges && { pool }),
            cost: spell.cost,
            ...spellGrantFields(spell),
        }));
    });

    const scrolls = consumables.flatMap(({ itemId, row, spellId, label }) => {
        const spell =
            spellId &&
            itemStatsFromRow(row)?.spells?.find(
                (candidate) => candidate.spellId === spellId
            );

        if (!spell || !spellId) return [];

        return [
            {
                spellId,
                key: `consumable:${itemId}:spell:${spellId}`,
                label: label ?? row.name,
                pool: consumablePoolKey(itemId),
                cost: 1,
                ...spellGrantFields({
                    castLevel: spell.castLevel,
                    dc: spell.dc,
                    attackBonus: spell.attackBonus,
                }),
            },
        ];
    });

    return {
        grants: [...worn, ...scrolls],
        pools: { ...itemPools(itemRows), ...consumablePools(consumables) },
    };
}
