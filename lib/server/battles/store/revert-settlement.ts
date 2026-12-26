import { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';

import { loadSpendContext } from './spend-context';

import { addExperience } from '@/lib/constants/characters/experience';
import { InventoryLogKind } from '@/lib/constants/characters/inventory';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import type { Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translate/translator';
import {
    lockCharacters,
    type LockedCharacter,
} from '@/lib/server/characters/lock';
import {
    type CharacterLogInput,
    writeCharacterLog,
} from '@/lib/server/characters/log';
import {
    type BattleSettlement,
    readSettlement,
    type SettledCharacter,
} from '@/lib/utils/battle/store/settlement';
import {
    hasAdditions,
    takeBackGains,
} from '@/lib/utils/characters/resources/additions';
import { compactResources } from '@/lib/utils/characters/resources/hp';
import { toInputJson } from '@/lib/utils/common/records/json';
import { normalizeItems } from '@/lib/utils/inventory/items';
import { returnCoins, walletToPurse } from '@/lib/utils/inventory/money';
import { returnConsumables } from '@/lib/utils/items/consumables';
import type { Ruleset } from '@/lib/utils/rules';
import { currencyValueOf } from '@/lib/utils/rules/systems';
import type { CharacterResources } from '@/types/characters/state';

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

async function loadSettlement(
    tx: SceneTx,
    battleId: string
): Promise<BattleSettlement> {
    const row = await tx.battleScene.findUnique({
        where: { id: battleId },
        select: { settlement: true },
    });

    return readSettlement(row?.settlement);
}

/** What an earlier completion left on the sheets although it was rolled back: the next one must not add it again */
export async function undoneSettlement(
    tx: SceneTx,
    battle: Pick<SettledBattle, 'battleId' | 'rules'>
): Promise<BattleSettlement> {
    if (!hasAdditions(battle.rules)) return {};

    const stored = await loadSettlement(tx, battle.battleId);

    return Object.fromEntries(
        Object.entries(stored).flatMap(([id, { system }]) =>
            system ? [[id, { system }]] : []
        )
    );
}

/** A number somebody set after the completion stays */
function restoreScales(
    r: CharacterResources,
    changes: NonNullable<SettledCharacter['scales']>
): CharacterResources {
    const scales = { ...r.scales };

    for (const [id, { before, after }] of Object.entries(changes)) {
        if (scales[id] !== after) continue;

        if (before === null) delete scales[id];
        else scales[id] = before;
    }

    return compactResources({ ...r, scales });
}

async function takeBackResources(
    tx: Prisma.TransactionClient,
    battle: SettledBattle,
    settlement: BattleSettlement,
    locked: Map<string, LockedCharacter>
): Promise<BattleSettlement> {
    const left: BattleSettlement = {};

    for (const [id, { system, scales }] of Object.entries(settlement)) {
        const row = locked.get(id);

        if (!(system || scales) || !row) continue;

        const taken = system
            ? takeBackGains(
                  { resources: row.resources, records: system },
                  battle.rules
              )
            : { resources: row.resources, records: undefined };

        const resources = scales
            ? restoreScales(taken.resources, scales)
            : taken.resources;

        if (!isDeepStrictEqual(resources, compactResources(row.resources)))
            await tx.character.update({
                where: { id },
                data: { resources: resources as Prisma.InputJsonValue },
                select: { id: true },
            });

        if (taken.records) left[id] = { system: taken.records };
    }

    return left;
}

async function takeBackXp(
    tx: Prisma.TransactionClient,
    battle: SettledBattle,
    settlement: BattleSettlement,
    note: string,
    locked: Map<string, LockedCharacter>
) {
    const awarded = Object.entries(settlement).flatMap(([id, { xp }]) =>
        xp ? [{ id, xp }] : []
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

/** Gives back exactly what the completion took (without a ledger nothing); only records of additions already settled on the sheet stay in it */
export async function revertSettlement(
    tx: Prisma.TransactionClient,
    battle: SettledBattle
): Promise<void> {
    const settlement = await loadSettlement(tx, battle.battleId);

    let left: BattleSettlement = {};

    if (Object.keys(settlement).length > 0) {
        const note = (await getTranslator(battle.locale, 'characterProfile'))(
            'battleUndoNote'
        );

        const locked = await lockCharacters(
            tx,
            Object.entries(settlement).flatMap(([id, s]) =>
                s.xp || s.system || s.scales ? [id] : []
            ),
            battle.campaignId
        );

        left = await takeBackResources(tx, battle, settlement, locked);
        await takeBackXp(tx, battle, settlement, note, locked);
        await returnSpending(tx, battle, settlement, note);
    }

    await writeSettlement(tx, battle.battleId, left);
}
