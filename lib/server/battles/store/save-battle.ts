import { Prisma } from '@prisma/client';

import { assertHeroesUnchanged } from './assert-heroes-unchanged';
import { prepareSave } from './prepare-save';
import { settleStatusChange } from './settle-status-change';
import { updateParticipantsSql } from './update-participants-sql';
import { keepTerrainInLastSnapshot, writeSnapshot } from './write-snapshot';

import {
    BATTLE_LOG_TEXT_FALLBACK,
    battleSnapshotsKept,
} from '@/lib/constants/battle';
import { DEFAULT_LOCALE } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { lockMapRow } from '@/lib/server/battle-maps/library-service';
import { formatBattleLog } from '@/lib/utils/battle/log/lines';
import { persistedMap } from '@/lib/utils/battle/map-storage/persisted-map';
import { BattleConflictError } from '@/lib/utils/battle/store/errors';
import {
    buildSnapshotState,
    isEmptyMapState,
} from '@/lib/utils/battle/store/snapshot-state';
import { jsonEqual } from '@/lib/utils/battle/store/stable-json';
import type { BattleDb } from '@/lib/utils/battle/store/types';
import type {
    BattleDelta,
    BattleMutationOutcome,
    BattleWrite,
    LoadedBattle,
} from '@/lib/utils/battle/store/types';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleMapState } from '@/types/battle/grid';

function jsonOrNull(
    value: unknown
): Prisma.InputJsonValue | typeof Prisma.DbNull {
    return value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}

async function writeMapState(
    tx: Pick<Prisma.TransactionClient, 'battleMapState'>,
    battleId: string,
    state: BattleMapState | null
) {
    if (!state || isEmptyMapState(state)) {
        await tx.battleMapState.deleteMany({ where: { battleId } });

        return;
    }

    const data = {
        removedEdges: state.removedEdges as Prisma.InputJsonValue,
        doors: toInputJson(state.doors),
        fog: state.fog ? toInputJson(state.fog) : Prisma.DbNull,
    };

    await tx.battleMapState.upsert({
        where: { battleId },
        create: { battleId, ...data, version: 1 },
        update: { ...data, version: { increment: 1 } },
    });
}

type SaveScope = {
    before: LoadedBattle;
    outcome: BattleMutationOutcome;
    write: BattleWrite;
} & Pick<
    ReturnType<typeof prepareSave>,
    | 'beforeStored'
    | 'diff'
    | 'writes'
    | 'sceneState'
    | 'events'
    | 'clearHistory'
    | 'turnStartedAt'
>;

async function assertPinnedMap(
    tx: Prisma.TransactionClient,
    { outcome }: SaveScope
) {
    const patch = outcome.scene ?? {};

    if (patch.mapRef) {
        const { mapId, version } = patch.mapRef;

        await lockMapRow(tx, mapId, 'share');

        const pinned = await tx.battleMapVersion.findUnique({
            where: { mapId_version: { mapId, version } },
            select: { version: true },
        });

        if (!pinned) throw new BattleConflictError();
    }
}

async function updateScene(tx: Prisma.TransactionClient, s: SaveScope) {
    const { before, outcome, events, clearHistory, turnStartedAt } = s;

    const { scene } = before;

    const patch = outcome.scene ?? {};

    const { count } = await tx.battleScene.updateMany({
        where: { id: scene.id, version: scene.version },
        data: {
            version: { increment: 1 },
            eventSeq: clearHistory
                ? events.length
                : scene.eventSeq + events.length,
            ...(patch.status !== undefined && { status: patch.status }),
            ...(patch.round !== undefined && { currentRound: patch.round }),
            ...(patch.turnIndex !== undefined && {
                currentTurnIndex: patch.turnIndex,
            }),
            ...(patch.pendingChoice !== undefined && {
                pendingCritChoice: jsonOrNull(patch.pendingChoice),
            }),
            ...(s.sceneState !== undefined && {
                systemState: s.sceneState
                    ? toInputJson(s.sceneState)
                    : Prisma.DbNull,
            }),
            ...(patch.startedAt !== undefined && {
                startedAt: patch.startedAt,
            }),
            ...(turnStartedAt !== (scene.turnStartedAt ?? null) && {
                turnStartedAt,
            }),
            ...(patch.completedAt !== undefined && {
                completedAt: patch.completedAt,
            }),
            ...(patch.map !== undefined && {
                map: jsonOrNull(
                    patch.map &&
                        persistedMap(
                            before.meta,
                            patch.map,
                            patch.mapState === undefined
                                ? before.meta.mapState
                                : patch.mapState
                        )
                ),
            }),
            ...(patch.mapRef && { mapVersion: patch.mapRef.version }),
            ...(patch.plan !== undefined && { plan: jsonOrNull(patch.plan) }),
            ...(patch.rules !== undefined && {
                rules: patch.rules as Prisma.InputJsonValue,
            }),
        },
    });

    if (count === 0) throw new BattleConflictError();
}

async function writeParticipants(
    tx: Prisma.TransactionClient,
    { before, outcome, writes }: SaveScope
) {
    const { scene } = before;

    const patch = outcome.scene ?? {};

    if (
        patch.mapState !== undefined &&
        !(
            isEmptyMapState(before.meta.mapState) &&
            isEmptyMapState(patch.mapState)
        )
    )
        await writeMapState(tx, scene.id, patch.mapState);

    if (writes.created.length > 0) {
        await tx.battleParticipant.createMany({
            data: writes.created.map((p) => ({
                ...p.columns,
                battleId: scene.id,
                snapshot: toInputJson(p.snapshot),
                state: toInputJson(p.state),
                snapshotHash: p.snapshotHash,
            })),
        });
    }

    if (writes.removed.length > 0) {
        await tx.battleParticipant.deleteMany({
            where: {
                battleId: scene.id,
                id: { in: writes.removed.map((p) => p.columns.id) },
            },
        });
    }

    if (writes.updated.length > 0)
        await tx.$executeRaw(updateParticipantsSql(scene.id, writes.updated));
}

async function writeHistory(
    tx: Prisma.TransactionClient,
    { before, outcome, diff, events, clearHistory, beforeStored }: SaveScope
) {
    const { scene } = before;

    const patch = outcome.scene ?? {};

    if (outcome.history && 'cancelFromSeq' in outcome.history) {
        await tx.battleEvent.updateMany({
            where: {
                battleId: scene.id,
                seq: { gte: outcome.history.cancelFromSeq },
                cancelledAt: null,
            },
            data: { cancelledAt: new Date() },
        });
        await tx.battleSnapshot.deleteMany({
            where: {
                battleId: scene.id,
                seq: { gte: outcome.history.cancelFromSeq },
            },
        });
    }

    if (clearHistory) {
        await tx.battleEvent.deleteMany({ where: { battleId: scene.id } });
        await tx.battleSnapshot.deleteMany({
            where: { battleId: scene.id },
        });
    }

    const terrainBefore = before.meta.map?.terrain ?? null;

    const terrainChanged =
        patch.map !== undefined &&
        !jsonEqual(terrainBefore, patch.map?.terrain ?? null);

    if (events.length > 0) {
        await writeSnapshot(tx, scene.id, {
            seq: events[0].seq,
            state: buildSnapshotState(
                scene,
                beforeStored,
                diff,
                before.meta.map,
                {
                    mapState: before.meta.mapState,
                    mapRef: before.meta.mapRef,
                    mapStateChanged: patch.mapState !== undefined,
                    terrainUnchanged: !terrainChanged,
                },
                before.meta.plan?.state
            ),
            kept: battleSnapshotsKept(patch.status ?? scene.status),
        });
        await tx.battleEvent.createMany({
            data: events.map((e) => ({
                ...e,
                battleId: scene.id,
                targets: e.targets as Prisma.InputJsonValue,
                details: e.details as Prisma.InputJsonValue,
                hpChanges: e.hpChanges as Prisma.InputJsonValue,
            })),
        });
    } else if (terrainChanged && !outcome.history)
        await keepTerrainInLastSnapshot(tx, scene.id, terrainBefore);
}

export async function saveBattle(
    db: BattleDb,
    before: LoadedBattle,
    outcome: BattleMutationOutcome,
    write: BattleWrite = { logLocale: DEFAULT_LOCALE }
): Promise<BattleDelta> {
    const t = BATTLE_LOG_TEXT_FALLBACK
        ? await getTranslator(write.logLocale)
        : undefined;

    const { delta, ...prepared } = prepareSave(
        before,
        outcome,
        t && ((log) => formatBattleLog(t, { log, resultText: '' }))
    );

    const scope: SaveScope = { before, outcome, write, ...prepared };

    await db.$transaction(async (tx) => {
        await assertPinnedMap(tx, scope);
        await updateScene(tx, scope);

        if (outcome.heroesRead)
            await assertHeroesUnchanged(
                tx,
                outcome.heroesRead,
                scope.diff.created
            );

        await writeParticipants(tx, scope);
        await writeHistory(tx, scope);
        await settleStatusChange(tx, scope);
    });

    return delta;
}
