import { redactDeltaForPlayers, viewerOf } from '../battle-response';
import { buildClientDelta } from '../client-delta';
import { deltaFogOf } from '../delta-fog';
import { buildPusherMessages } from '../pusher-messages';
import type {
    BattleOperationOutcome,
    MutationResult,
    PipelineDeps,
} from './types';

import { BattleStatus } from '@/lib/constants/battle';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import type {
    BattleDelta,
    BattleSceneState,
    LoadedBattle,
} from '@/lib/utils/battle/store';
import { eventToBattleAction } from '@/lib/utils/battle/store';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';

async function sceneAfter(args: {
    loaded: LoadedBattle;
    result: MutationResult;
    delta: BattleDelta;
    battleId: string;
    deps: PipelineDeps;
}) {
    const { loaded, result, delta, battleId, deps } = args;

    const after: BattleSceneState = {
        ...applyScenePatch(loaded.scene, result.scene ?? {}),
        version: delta.version,
        eventSeq: delta.events.at(-1)?.seq ?? loaded.scene.eventSeq,
        turnStartedAt: delta.scene?.turnStartedAt ?? null,
    };

    const cancelledFrom = !result.history
        ? undefined
        : 'cancelFromSeq' in result.history
          ? result.history.cancelFromSeq
          : 0;

    const knowledge =
        cancelledFrom === undefined
            ? undefined
            : cancelledFrom === 0
              ? {}
              : await deps.loadKnowledge?.(battleId);

    return { after, cancelledFrom, knowledge };
}

/** Builds the client delta, publishes to Pusher and returns the requester's (redacted) reply. */
export async function emitPhase(args: {
    userId: string;
    loaded: LoadedBattle;
    result: MutationResult;
    delta: BattleDelta;
    awaiting: 'victory' | 'defeat' | null;
    params: { id: string; battleId: string };
    deps: PipelineDeps;
}): Promise<BattleOperationOutcome> {
    const { userId, loaded, result, delta, awaiting, params, deps } = args;

    const { id: campaignId, battleId } = params;

    const { after, cancelledFrom, knowledge } = await sceneAfter({
        loaded,
        result,
        delta,
        battleId,
        deps,
    });

    const clientDelta = buildClientDelta({
        before: loaded,
        after,
        participants: result.participants,
        pending: result.pending,
        stored: delta.upserted,
        fullIds: delta.fullIds,
        log: delta.events.map((e) => eventToBattleAction(e, battleId)),
        cancelledFrom,
        knowledge,
        map: result.scene?.map,
        mapState: result.scene?.mapState,
        mapRef: result.scene?.mapRef,
        plan: result.scene?.plan,
    });

    const fog = deltaFogOf(loaded, result.scene);

    if (
        loaded.scene.status === BattleStatus.ACTIVE &&
        after.status !== BattleStatus.ACTIVE
    )
        deps.onLeftActive?.(campaignId, battleId);

    deps.publish(
        buildPusherMessages({
            before: loaded.scene,
            after,
            participants: result.participants,
            rules: loaded.meta.rules,
            pending: result.pending,
            wasAwaiting: awaiting !== null,
            hold: planHolds(
                result.scene?.plan !== undefined
                    ? result.scene.plan
                    : loaded.meta.plan
            ),
            delta: clientDelta,
            fog,
        })
    );

    const reply = loaded.isDM
        ? clientDelta
        : redactDeltaForPlayers(
              clientDelta,
              result.participants,
              loaded.meta.rules,
              viewerOf({ userId }, result.participants),
              fog
          ).delta;

    return {
        delta: reply,
        version: clientDelta.version,
        ...(result.response && { response: result.response }),
    };
}
