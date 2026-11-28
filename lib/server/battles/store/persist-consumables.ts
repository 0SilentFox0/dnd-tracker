import type { Prisma } from '@prisma/client';

import { persistedHeroes } from './persist-resources';
import { loadSpendContext, type SpendTx } from './spend-context';

import { InventoryLogKind } from '@/lib/constants/inventory';
import { toInputJson } from '@/lib/utils/common/json';
import { normalizeItems } from '@/lib/utils/inventory/items';
import {
    consumableSpend,
    spendConsumables,
} from '@/lib/utils/items/consumables';
import type { BattleParticipant } from '@/types/battle';

export async function persistConsumables(
    tx: SpendTx,
    battle: { campaignId: string },
    participants: BattleParticipant[]
): Promise<void> {
    const spent = persistedHeroes(participants).flatMap((h) => {
        const byItem = consumableSpend(h);

        return Object.keys(byItem).length > 0
            ? [{ characterId: h.basicInfo.sourceId, byItem }]
            : [];
    });

    if (spent.length === 0) return;

    const { campaign, inventoryOf } = await loadSpendContext(
        tx,
        battle.campaignId,
        spent.map((s) => s.characterId)
    );

    const logs: Prisma.InventoryLogCreateManyInput[] = [];

    for (const { characterId, byItem } of spent) {
        const inv = inventoryOf.get(characterId);

        if (!inv) continue;

        const { items, used } = spendConsumables(
            normalizeItems(inv.items),
            byItem
        );

        if (used.length === 0) continue;

        await tx.characterInventory.update({
            where: { characterId },
            data: { items: toInputJson(items) },
        });

        if (campaign)
            logs.push(
                ...used.map((u) => ({
                    campaignId: battle.campaignId,
                    characterId,
                    actorUserId: campaign.dmUserId,
                    kind: InventoryLogKind.ITEM_USE,
                    delta: { item: u.item, qty: -u.qty },
                    note: null,
                }))
            );
    }

    if (logs.length > 0) await tx.inventoryLog.createMany({ data: logs });
}
