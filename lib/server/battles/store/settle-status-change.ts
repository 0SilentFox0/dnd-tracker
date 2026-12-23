import { Prisma } from '@prisma/client';

import { persistConsumables } from './persist-consumables';
import { persistIngredients } from './persist-ingredients';
import { persistCharacterResources } from './persist-resources';
import { battleResultOf, persistBattleXp } from './persist-xp';
import {
    revertSettlement,
    undoneSettlement,
    writeSettlement,
} from './revert-settlement';

import {
    BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE,
    BattleStatus,
} from '@/lib/constants/battle';
import { mergeSettlements } from '@/lib/utils/battle/store/settlement';
import type {
    BattleMutationOutcome,
    BattleWrite,
    LoadedBattle,
} from '@/lib/utils/battle/store/types';

function pruneSnapshotsSql(battleId: string): Prisma.Sql {
    return Prisma.sql`
    DELETE FROM battle_snapshots
    WHERE "battleId" = ${battleId} AND seq < (
      SELECT seq FROM battle_snapshots WHERE "battleId" = ${battleId}
      ORDER BY seq DESC OFFSET ${BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE - 1} LIMIT 1
    )
  `;
}

/** Writes outside the battle: applied when it becomes completed, taken back when a rollback reopens it. */
export async function settleStatusChange(
    tx: Prisma.TransactionClient,
    s: {
        before: LoadedBattle;
        outcome: BattleMutationOutcome;
        write: BattleWrite;
        clearHistory: boolean;
    }
): Promise<void> {
    const { scene, meta } = s.before;

    const { participants, events } = s.outcome;

    const status = s.outcome.scene?.status ?? scene.status;

    const wasCompleted = scene.status === BattleStatus.COMPLETED;

    // rolled back to a state that is already won or lost: the same save completes the battle again
    const completes =
        status === BattleStatus.COMPLETED &&
        (!wasCompleted || battleResultOf(events) !== undefined);

    const battle = {
        campaignId: scene.campaignId,
        battleId: scene.id,
        rules: meta.rules,
        locale: s.write.logLocale,
    };

    // starting clears the history too, but only a reset begins a new run: what the finished one gave and took stands
    if (s.clearHistory && status === BattleStatus.PREPARED)
        await writeSettlement(tx, scene.id, {});
    else if (wasCompleted && (completes || status !== BattleStatus.COMPLETED))
        await revertSettlement(tx, battle);

    if (!completes) return;

    const settlement = mergeSettlements(
        await persistCharacterResources(
            tx,
            battle,
            participants,
            await undoneSettlement(tx, battle)
        ),
        await persistBattleXp(tx, battle, participants, events),
        await persistConsumables(tx, battle, participants),
        await persistIngredients(tx, battle, participants)
    );

    await writeSettlement(tx, scene.id, settlement);
    await tx.$executeRaw(pruneSnapshotsSql(scene.id));
}
