import { BATTLE_LOG_TEXT_FALLBACK } from '@/lib/constants/battle';
import { encodeLog } from '@/lib/utils/battle/log/codec';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import {
    diffParticipants,
    type ParticipantsDiff,
} from '@/lib/utils/battle/store/diff-participants';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import type {
    BattleDelta,
    BattleMutationOutcome,
    BattleSceneState,
    LoadedBattle,
    StoredBattleEvent,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function toStored(
    participants: BattleParticipant[],
    pending: BattleParticipant[]
): StoredParticipant[] {
    return [
        ...participants.map((p, i) =>
            splitParticipant(p, { orderIndex: i, isPending: false })
        ),
        ...pending.map((p, i) =>
            splitParticipant(p, { orderIndex: i, isPending: true })
        ),
    ];
}

export interface PreparedSave {
    beforeStored: StoredParticipant[];
    diff: ParticipantsDiff;
    events: StoredBattleEvent[];
    clearHistory: boolean;
    delta: BattleDelta;
    turnStartedAt: Date | null;
}

export function prepareSave(
    before: LoadedBattle,
    outcome: BattleMutationOutcome,
    logText?: (log: LogLine[]) => string
): PreparedSave {
    const { scene } = before;

    const beforeStored = toStored(before.participants, before.pending);

    const diff = diffParticipants(
        beforeStored,
        toStored(outcome.participants, outcome.pending)
    );

    const clearHistory = Boolean(outcome.history && 'clear' in outcome.history);

    const firstSeq = clearHistory ? 1 : scene.eventSeq + 1;

    const events: StoredBattleEvent[] = outcome.events.map((e, i) => ({
        seq: firstSeq + i,
        type: e.type,
        round: e.round,
        actorId: e.actorId ?? null,
        targets: e.targets ?? [],
        details: e.details ?? {},
        hpChanges: e.hpChanges ?? [],
        resultText: e.resultText,
    }));

    const stored = events.map((e) => {
        const log = (e.details as { log?: LogLine[] }).log;

        if (!log) return e;

        const resultText =
            logText && BATTLE_LOG_TEXT_FALLBACK ? logText(log) : e.resultText;

        return {
            ...e,
            resultText,
            details: { ...e.details, log: encodeLog(log) },
        };
    });

    const nextPatched = applyScenePatch(scene, outcome.scene ?? {});

    const moved =
        nextPatched.round !== scene.round ||
        nextPatched.turnIndex !== scene.turnIndex ||
        nextPatched.status !== scene.status;

    const turnStartedAt = moved
        ? new Date()
        : (nextPatched.turnStartedAt ?? null);

    const nextScene: BattleSceneState = { ...nextPatched, turnStartedAt };

    const delta: BattleDelta = {
        battleId: scene.id,
        version: scene.version + 1,
        scene: {
            status: nextScene.status,
            round: nextScene.round,
            turnIndex: nextScene.turnIndex,
            pendingChoice: nextScene.pendingChoice,
            turnStartedAt,
            ...(nextScene.sceneState && { sceneState: nextScene.sceneState }),
        },
        upserted: [...diff.created, ...diff.updated.map((u) => u.next)].map(
            (p) => joinParticipant(p, scene.id)
        ),
        fullIds: [
            ...diff.created,
            ...diff.updated.filter((u) => u.snapshotChanged).map((u) => u.next),
        ].map((p) => p.columns.id),
        removed: diff.removed.map((p) => p.columns.id),
        events,
    };

    return {
        beforeStored,
        diff,
        events: stored,
        clearHistory,
        delta,
        turnStartedAt,
    };
}
