import type { Prisma } from '@prisma/client';

import { persistedHeroes } from './persist-resources';
import { loadSpendContext, type SpendTx } from './spend-context';

import {
    type Coin,
    COIN_VALUE,
    InventoryLogKind,
} from '@/lib/constants/characters/inventory';
import type { BattleSettlement } from '@/lib/utils/battle/store/settlement';
import { toInputJson } from '@/lib/utils/common/records/json';
import { normalizeItems } from '@/lib/utils/inventory/items';
import {
    spendCoins,
    toCopper,
    walletToPurse,
} from '@/lib/utils/inventory/money';
import { spendConsumables } from '@/lib/utils/items/consumables';
import type { Ruleset } from '@/lib/utils/rules';
import { currencyValueOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

type Wallet = { gold: number; silver: number; copper: number };

export function spendCp(
    wallet: Wallet,
    cp: number,
    value: Record<Coin, number> = COIN_VALUE
): Wallet {
    const purse = walletToPurse(wallet);

    const wholeGp = Math.floor(cp / value.gp);

    const rest = cp - wholeGp * value.gp;

    const afterGp =
        toCopper(purse, value) < cp
            ? null
            : spendCoins(purse, wholeGp, 'gp', value);

    const next = (afterGp && spendCoins(afterGp, rest, 'cp', value)) ?? {
        gp: 0,
        sp: 0,
        cp: 0,
    };

    return { gold: next.gp, silver: next.sp, copper: next.cp };
}

export async function persistIngredients(
    tx: SpendTx,
    battle: { campaignId: string; rules: Ruleset },
    participants: BattleParticipant[]
): Promise<BattleSettlement> {
    const settled: BattleSettlement = {};

    if (!battle.rules.outOfCombat.persistResources) return settled;

    const spent = persistedHeroes(participants).flatMap((h) => {
        const stock = h.battleData.ingredientStock;

        if (!stock) return [];

        const byItem = Object.fromEntries(
            stock.items.filter((i) => i.used > 0).map((i) => [i.id, i.used])
        );

        return Object.keys(byItem).length > 0 || stock.usedCp > 0
            ? [
                  {
                      characterId: h.basicInfo.sourceId,
                      byItem,
                      usedCp: stock.usedCp,
                  },
              ]
            : [];
    });

    if (spent.length === 0) return settled;

    const { campaign, inventoryOf } = await loadSpendContext(
        tx,
        battle.campaignId,
        spent.map((s) => s.characterId)
    );

    const value = currencyValueOf(battle.rules);

    const logs: Prisma.InventoryLogCreateManyInput[] = [];

    for (const { characterId, byItem, usedCp } of spent) {
        const inv = inventoryOf.get(characterId);

        if (!inv) continue;

        const { items, taken } = spendConsumables(
            normalizeItems(inv.items),
            byItem
        );

        const before = toCopper(walletToPurse(inv), value);

        const wallet = usedCp > 0 ? spendCp(inv, usedCp, value) : inv;

        const paidCp = before - toCopper(walletToPurse(wallet), value);

        if (taken.length === 0 && paidCp <= 0) continue;

        await tx.characterInventory.update({
            where: { characterId },
            data: {
                items: toInputJson(items),
                gold: wallet.gold,
                silver: wallet.silver,
                copper: wallet.copper,
            },
        });

        settled[characterId] = {
            ...(taken.length > 0 && { items: taken }),
            ...(paidCp > 0 && {
                coins: {
                    gp: inv.gold - wallet.gold,
                    sp: inv.silver - wallet.silver,
                    cp: inv.copper - wallet.copper,
                },
            }),
        };

        if (!campaign) continue;

        const base = {
            campaignId: battle.campaignId,
            characterId,
            actorUserId: campaign.dmUserId,
            note: null,
        };

        logs.push(
            ...taken.map(({ item, qty }) => ({
                ...base,
                kind: InventoryLogKind.ITEM_USE,
                delta: { item: item.name, qty: -qty },
            }))
        );

        if (paidCp > 0) {
            logs.push({
                ...base,
                kind: InventoryLogKind.MONEY_SPEND,
                delta: {
                    gp: wallet.gold - inv.gold,
                    sp: wallet.silver - inv.silver,
                    cp: wallet.copper - inv.copper,
                },
            });
        }
    }

    if (logs.length > 0) await tx.inventoryLog.createMany({ data: logs });

    return settled;
}
