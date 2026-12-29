import type { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { lockCharacters,type LockedCharacter } from '@/lib/server/characters/lock';
import {
    type CharacterLogInput,
    writeCharacterLog,
} from '@/lib/server/characters/log';
import { storedPayment } from '@/lib/server/characters/payment-guard';
import type {
    BattleSettlement,
    SettledCharacter,
} from '@/lib/utils/battle/store/settlement';
import {
    addBattleGains,
    hasAdditions,
} from '@/lib/utils/characters/resources/additions';
import {
    battleResultLogData,
    battleResultOutcome,
} from '@/lib/utils/characters/resources/battle';
import { compactResources } from '@/lib/utils/characters/resources/hp';
import {
    keptScales,
    scalesAfterBattle,
} from '@/lib/utils/characters/resources/scales';
import type { Ruleset } from '@/lib/utils/rules';
import {
    marksOf,
    withMarks,
} from '@/lib/utils/rules/magic-layers/convert/marks';
import { paymentOf } from '@/lib/utils/rules/magic-layers/payment-lock';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    readStoredColumn,
    STORED_COLUMN,
    storedColumnUpdate,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

export function persistedHeroes(
    participants: BattleParticipant[]
): BattleParticipant[] {
    const seen = new Set<string>();

    return participants.filter((p) => {
        const { sourceType, sourceId, isExtraTurnSlot } = p.basicInfo;

        if (
            sourceType !== ParticipantSourceType.CHARACTER ||
            isExtraTurnSlot ||
            seen.has(sourceId)
        )
            return false;

        seen.add(sourceId);

        return true;
    });
}

/** Completing again after a rollback changes nothing on the sheet: the line of the first completion already says it. */
async function withoutRepeated(
    tx: Pick<Prisma.TransactionClient, 'characterLog'>,
    battleId: string,
    logs: Array<{ entry: CharacterLogInput; unchanged: boolean }>
): Promise<CharacterLogInput[]> {
    const unchanged = logs.flatMap((l) =>
        l.unchanged ? [l.entry.characterId] : []
    );

    if (unchanged.length === 0) return logs.map((l) => l.entry);

    const known = await tx.characterLog.findMany({
        where: {
            characterId: { in: unchanged },
            kind: CharacterLogKind.BATTLE_RESULT,
            data: { path: ['battleId'], equals: battleId },
        },
        select: { characterId: true },
    });

    const logged = new Set(known.map((k) => k.characterId));

    return logs
        .filter((l) => !l.unchanged || !logged.has(l.entry.characterId))
        .map((l) => l.entry);
}

/** What the completion wrote of the scales, so that a rollback can put the old numbers back */
function scaleChanges(
    before: CharacterResources,
    after: CharacterResources
): SettledCharacter['scales'] {
    const changes = Object.entries(after.scales ?? {}).flatMap(([id, value]) => {
        const old = before.scales?.[id] ?? null;

        return old === value
            ? []
            : [[id, { before: old, after: value }] as const];
    });

    return changes.length ? Object.fromEntries(changes) : undefined;
}

async function clearRerollToken(
    tx: Pick<Prisma.TransactionClient, 'character'>,
    rules: Ruleset,
    row: LockedCharacter
) {
    const token = ruleSystemOf(rules).combat.rerollToken;

    if (
        !token ||
        !readStoredColumn(rules, row, STORED_COLUMN.inspiration, 'boolean')
    )
        return;

    await tx.character.update({
        where: { id: row.id },
        data: storedColumnUpdate(
            row,
            STORED_COLUMN.inspiration,
            false
        ) as Prisma.CharacterUpdateInput,
    });
}

function resultLog(
    battle: { campaignId: string; battleId: string },
    characterId: string,
    before: CharacterResources,
    after: CharacterResources,
    hero: BattleParticipant
): { entry: CharacterLogInput; unchanged: boolean } {
    return {
        entry: {
            campaignId: battle.campaignId,
            characterId,
            actorUserId: null,
            kind: CharacterLogKind.BATTLE_RESULT,
            data: battleResultLogData(before, after, hero, battle.battleId),
        },
        unchanged: isDeepStrictEqual(after, compactResources(before)),
    };
}

/** `undone` is the settlement a rollback left: gains that are on the sheets already */
export async function persistCharacterResources(
    tx: Pick<
        Prisma.TransactionClient,
        'character' | 'characterLog' | '$queryRaw'
    >,
    battle: { campaignId: string; battleId: string; rules: Ruleset },
    participants: BattleParticipant[],
    undone: BattleSettlement = {}
): Promise<BattleSettlement> {
    const { persistResources } = battle.rules.outOfCombat;

    const system = ruleSystemOf(battle.rules).participant;

    const adds = hasAdditions(battle.rules);

    const scales = keptScales(battle.rules);

    const keepsScale = (p: BattleParticipant) =>
        scales.some((s) => p.battleData.scales?.[s.id]);

    if (
        !persistResources &&
        !(system?.persist ?? []).length &&
        !adds &&
        !scales.length
    )
        return undone;

    // the sheet is read only for heroes that have something to write back
    const heroes = persistedHeroes(participants).filter(
        (h) =>
            persistResources ||
            adds ||
            keepsScale(h) ||
            battleResultOutcome({}, h, battle.rules).clearInspiration
    );

    if (heroes.length === 0) return undone;

    const lockedHeroes = await lockCharacters(
        tx,
        heroes.map((h) => h.basicInfo.sourceId),
        battle.campaignId
    );

    // a battle rolled back and completed again may still count in the payment switched away from
    const oldPayment =
        persistResources &&
        (await storedPayment(tx, battle.campaignId)) !== paymentOf(battle.rules);

    const logs: Array<{ entry: CharacterLogInput; unchanged: boolean }> = [];

    const settled: BattleSettlement = { ...undone };

    for (const hero of heroes) {
        const row = lockedHeroes.get(hero.basicInfo.sourceId);

        if (!row) continue;

        const before = row.resources;

        const outcome = battleResultOutcome(before, hero, battle.rules);

        const spent = oldPayment
            ? withMarks(outcome.resources, marksOf(before))
            : outcome.resources;

        const gained = addBattleGains(
            {
                resources: persistResources ? spent : before,
                records: undone[row.id]?.system,
            },
            hero,
            battle.rules
        );

        const { records } = gained;

        const resources = scalesAfterBattle(
            gained.resources,
            hero,
            battle.rules,
            row.characteristics
        );

        const changedScales = scaleChanges(before, resources);

        if (
            persistResources ||
            !isDeepStrictEqual(resources, compactResources(before))
        )
            await tx.character.update({
                where: { id: row.id },
                data: { resources: resources as Prisma.InputJsonValue },
            });

        if (records || changedScales)
            settled[row.id] = {
                ...(records && { system: records }),
                ...(changedScales && { scales: changedScales }),
            };
        else delete settled[row.id];

        if (outcome.clearInspiration)
            await clearRerollToken(tx, battle.rules, row);

        if (persistResources)
            logs.push(resultLog(battle, row.id, before, spent, hero));
    }

    await writeCharacterLog(
        tx,
        await withoutRepeated(tx, battle.battleId, logs)
    );

    return settled;
}
