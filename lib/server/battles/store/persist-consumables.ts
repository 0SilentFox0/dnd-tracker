import type { Prisma } from '@prisma/client';

import { persistedHeroes } from './persist-resources';
import { loadSpendContext, type SpendTx } from './spend-context';

import { InventoryLogKind } from '@/lib/constants/characters/inventory';
import type { BattleSettlement } from '@/lib/utils/battle/store/settlement';
import { toInputJson } from '@/lib/utils/common/records/json';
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
): Promise<BattleSettlement> {
    const spent = persistedHeroes(participants).flatMap((h) => {
        const byItem = consumableSpend(h);

        return Object.keys(byItem).length > 0
            ? [{ characterId: h.basicInfo.sourceId, byItem }]
            : [];
    });

    const settled: BattleSettlement = {};

    if (spent.length === 0) return settled;

    const { campaign, inventoryOf } = await loadSpendContext(
        tx,
        battle.campaignId,
        spent.map((s) => s.characterId)
    );

    const logs: Prisma.InventoryLogCreateManyInput[] = [];

    for (const { characterId, byItem } of spent) {
        const inv = inventoryOf.get(characterId);

        if (!inv) continue;

        const { items, taken } = spendConsumables(
            normalizeItems(inv.items),
            byItem
        );

        if (taken.length === 0) continue;

        await tx.characterInventory.update({
            where: { characterId },
            data: { items: toInputJson(items) },
        });

        settled[characterId] = { items: taken };

        if (campaign)
            logs.push(
                ...taken.map(({ item, qty }) => ({
                    campaignId: battle.campaignId,
                    characterId,
                    actorUserId: campaign.dmUserId,
                    kind: InventoryLogKind.ITEM_USE,
                    delta: { item: item.name, qty: -qty },
                    note: null,
                }))
            );
    }

    if (logs.length > 0) await tx.inventoryLog.createMany({ data: logs });

    return settled;
}
