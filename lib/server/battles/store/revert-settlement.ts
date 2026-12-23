import { Prisma } from '@prisma/client';

import { loadSpendContext } from './spend-context';

import { CharacterLogKind } from '@/lib/constants/character-log';
import { addExperience } from '@/lib/constants/experience';
import { InventoryLogKind } from '@/lib/constants/inventory';
import type { Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translator';
import { lockCharacters } from '@/lib/server/characters/lock';
import {
    type CharacterLogInput,
    writeCharacterLog,
} from '@/lib/server/characters/log';
import {
    type BattleSettlement,
    readSettlement,
} from '@/lib/utils/battle/store/settlement';
import { toInputJson } from '@/lib/utils/common/json';
import { normalizeItems } from '@/lib/utils/inventory/items';
import { returnCoins, walletToPurse } from '@/lib/utils/inventory/money';
import { returnConsumables } from '@/lib/utils/items/consumables';
import type { Ruleset } from '@/lib/utils/rules';
import { currencyValueOf } from '@/lib/utils/rules/systems';

type SettledBattle = {
    campaignId: string;
    battleId: string;
    rules: Ruleset;
    locale: Locale;
};

type SceneTx = Pick<Prisma.TransactionClient, 'battleScene'>;

export async function writeSettlement(
    tx: SceneTx,
    battleId: string,
    settlement: BattleSettlement
): Promise<void> {
    await tx.battleScene.updateMany({
        where: { id: battleId },
        data: {
            settlement:
                Object.keys(settlement).length > 0
                    ? toInputJson(settlement)
                    : Prisma.DbNull,
        },
    });
}

async function takeBackXp(
    tx: Prisma.TransactionClient,
    battle: SettledBattle,
    settlement: BattleSettlement,
    note: string
) {
    const awarded = Object.entries(settlement).flatMap(([id, { xp }]) =>
        xp ? [{ id, xp }] : []
    );

    const locked = await lockCharacters(
        tx,
        awarded.map((a) => a.id)
    );

    const logs: CharacterLogInput[] = [];

    for (const { id, xp } of awarded) {
        const row = locked.get(id);

        if (!row) continue;

        const total = addExperience(row.experience, -xp);

        if (total === row.experience) continue;

        await tx.character.update({
            where: { id },
            data: { experience: total },
            select: { id: true },
        });

        logs.push({
            campaignId: battle.campaignId,
            characterId: id,
            actorUserId: null,
            kind: CharacterLogKind.XP,
            data: {
                amount: total - row.experience,
                total,
                note,
                battleId: battle.battleId,
            },
        });
    }

    await writeCharacterLog(tx, logs);
}

async function returnSpending(
    tx: Prisma.TransactionClient,
    battle: SettledBattle,
    settlement: BattleSettlement,
    note: string
) {
    const spent = Object.entries(settlement).filter(
        ([, s]) => s.items?.length || s.coins
    );

    if (spent.length === 0) return;

    const { campaign, inventoryOf } = await loadSpendContext(
        tx,
        battle.campaignId,
        spent.map(([id]) => id)
    );

    const value = currencyValueOf(battle.rules);

    const logs: Prisma.InventoryLogCreateManyInput[] = [];

    for (const [characterId, { items = [], coins }] of spent) {
        const inv = inventoryOf.get(characterId);

        if (!inv) continue;

        const before = walletToPurse(inv);

        const purse = coins ? returnCoins(before, coins, value) : before;

        await tx.characterInventory.update({
            where: { characterId },
            data: {
                ...(items.length > 0 && {
                    items: toInputJson(
                        returnConsumables(normalizeItems(inv.items), items)
                    ),
                }),
                gold: purse.gp,
                silver: purse.sp,
                copper: purse.cp,
            },
            select: { id: true },
        });

        if (!campaign) continue;

        const base = {
            campaignId: battle.campaignId,
            characterId,
            actorUserId: campaign.dmUserId,
            note,
        };

        logs.push(
            ...items.map(({ item, qty }) => ({
                ...base,
                kind: InventoryLogKind.ITEM_RETURN,
                delta: { item: item.name, qty },
            }))
        );

        if (coins)
            logs.push({
                ...base,
                kind: InventoryLogKind.MONEY_GAIN,
                delta: {
                    gp: purse.gp - before.gp,
                    sp: purse.sp - before.sp,
                    cp: purse.cp - before.cp,
                },
            });
    }

    if (logs.length > 0) await tx.inventoryLog.createMany({ data: logs });
}

/** Gives back exactly what the completion took. Battles completed before the ledger existed have none: nothing is returned. */
export async function revertSettlement(
    tx: Prisma.TransactionClient,
    battle: SettledBattle
): Promise<void> {
    const row = await tx.battleScene.findUnique({
        where: { id: battle.battleId },
        select: { settlement: true },
    });

    const settlement = readSettlement(row?.settlement);

    if (Object.keys(settlement).length > 0) {
        const note = (await getTranslator(battle.locale, 'characterProfile'))(
            'battleUndoNote'
        );

        await takeBackXp(tx, battle, settlement, note);
        await returnSpending(tx, battle, settlement, note);
    }

    await writeSettlement(tx, battle.battleId, {});
}
