import { BattleStatus } from '@/lib/constants/battle';
import { syncMapAuras } from '@/lib/utils/abilities/engine/effects/map-auras';
import { actionsOf } from '@/lib/utils/battle/actions/access';
import {
    dropDeadSensors,
    pruneExpiredMapEffects,
} from '@/lib/utils/battle/fog/sensors';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { placeParticipants } from '@/lib/utils/battle/grid/placement';
import { placeRevived } from '@/lib/utils/battle/grid/revive-placement';
import { lineText } from '@/lib/utils/battle/log/lines';
import { clearFallenEffects, dropAbsentHelp } from '@/lib/utils/battle/participant/fallen';
import { syncAllGrantedAttacks } from '@/lib/utils/battle/participant/granted-attacks';
import { reserveOf } from '@/lib/utils/battle/participant/reserve';
import {
    dropOrphanedEngulf,
    settleReturns,
} from '@/lib/utils/battle/participant/settle-returns';
import { dropSourceDown } from '@/lib/utils/battle/participant/source-down';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import { sweepOrphanedAnchored } from '@/lib/utils/battle/spell/anchored-zone';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import {
    battleActionToEvent,
    type NewBattleEvent,
    systemEvent,
} from '@/lib/utils/battle/store';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import { dismissExpiredSummons } from '@/lib/utils/battle/summon/dismiss';
import { revertExpiredTransforms } from '@/lib/utils/battle/transform/revert';
import {
    checkVictoryConditions,
    completeBattle,
} from '@/lib/utils/battle/turn/victory';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { BattlePlan } from '@/types/battle-plan';
import type { LogLine } from '@/types/text';

export function withVictory(
    scene: BattleSceneState,
    result: MutationResult,
    rules: Ruleset,
    hold = false
): MutationResult {
    const status = result.scene?.status ?? scene.status;

    if (status !== BattleStatus.ACTIVE) return result;

    const victory = checkVictoryConditions(
        result.participants,
        reserveOf(result.pending),
        rules,
        { hold }
    );

    if (!victory.result) return result;

    const round = result.scene?.round ?? scene.round;

    const { updatedParticipants, battleAction } = completeBattle(
        result.participants,
        victory.result,
        round,
        rules
    );

    return {
        ...result,
        participants: updatedParticipants,
        scene: {
            ...result.scene,
            status: BattleStatus.COMPLETED,
            completedAt: new Date(),
        },
        events: [
            ...result.events,
            battleActionToEvent({ ...battleAction, round }),
        ],
    };
}

/** A finished battle drops unresolved plan items. */
export function withPlanSettled(
    plan: BattlePlan | null | undefined,
    result: MutationResult
): MutationResult {
    if (
        result.scene?.status !== BattleStatus.COMPLETED ||
        !plan ||
        plan.state.pending.length === 0
    )
        return result;

    return {
        ...result,
        scene: {
            ...result.scene,
            plan: { ...plan, state: { ...plan.state, pending: [] } },
        },
    };
}

export function withoutTimedTerrainOnEnd(
    map: BattleMapConfig | null,
    before: BattleStatus,
    result: MutationResult
): MutationResult {
    if (
        result.scene?.status !== BattleStatus.COMPLETED ||
        before === BattleStatus.COMPLETED
    )
        return result;

    const current = currentMapOf(result.scene, map);

    const pruned = current
        ? pruneExpiredMapEffects(current, Number.POSITIVE_INFINITY)
        : null;

    return pruned
        ? { ...result, scene: { ...result.scene, map: pruned } }
        : result;
}

/** A battle that ends by itself holds no scene state either, like one the DM ends */
export function withoutSceneStateOnEnd(
    before: BattleSceneState,
    result: MutationResult
): MutationResult {
    if (
        result.scene?.status !== BattleStatus.COMPLETED ||
        before.status === BattleStatus.COMPLETED ||
        !applyScenePatch(before, result.scene).sceneState
    )
        return result;

    return { ...result, scene: { ...result.scene, sceneState: null } };
}

const withLines = (
    events: NewBattleEvent[],
    round: number,
    lines: LogLine[]
): NewBattleEvent[] =>
    lines.length > 0
        ? [...events, systemEvent(round, lineText(lines, '; '))]
        : events;

export function withPlacement(
    map: BattleMapConfig | null,
    scene: {
        status: BattleStatus;
        round: number;
        participants: BattleParticipant[];
    },
    result: MutationResult,
    place: boolean,
    rules: Ruleset
): MutationResult {
    const cleared = dropSourceDown(
        dropAbsentHelp(
            dropOrphanedEngulf(clearFallenEffects(result.participants, rules))
        )
    );

    if (cleared !== result.participants)
        result = { ...result, participants: cleared };

    const released = actionsOf(rules).releaseInvalidGrapples(
        result.participants,
        map
    );

    if (released.participants !== result.participants)
        result = {
            ...result,
            participants: released.participants,
            events: [
                ...result.events,
                systemEvent(
                    result.scene?.round ?? scene.round,
                    lineText(released.messages, '; ')
                ),
            ],
        };

    const returned = settleReturns(
        scene.participants,
        result.participants,
        map,
        cellFeetOf(rules)
    );

    if (returned.participants !== result.participants)
        result = {
            ...result,
            participants: returned.participants,
            events: [
                ...result.events,
                ...(returned.messages.length
                    ? [
                          systemEvent(
                              result.scene?.round ?? scene.round,
                              lineText(returned.messages, '; ')
                          ),
                      ]
                    : []),
            ],
        };

    const swept = sweepOrphanedAnchored(result.participants);

    if (swept !== result.participants)
        result = { ...result, participants: swept };

    const barred = ruleSystemOf(rules).magic.sustain.dropBarred?.(
        result.participants,
        rules
    );

    if (barred && barred.participants !== result.participants)
        result = {
            ...result,
            participants: barred.participants,
            events: [
                ...result.events,
                systemEvent(
                    result.scene?.round ?? scene.round,
                    lineText(barred.messages, '; ')
                ),
            ],
        };

    const currentMap = currentMapOf(result.scene, map);

    const sensorless =
        currentMap &&
        dropDeadSensors(
            currentMap,
            result.participants,
            ruleSystemOf(rules).magic.sustain.anchorLive
        );

    if (sensorless)
        result = {
            ...result,
            scene: { ...result.scene, map: sensorless },
        };

    const orphaned = ruleSystemOf(rules).magic.sustain.dropOrphaned(
        result.participants,
        sensorless || currentMap,
        result.scene?.round ?? scene.round
    );

    if (orphaned.participants !== result.participants)
        result = {
            ...result,
            participants: orphaned.participants,
            events: withLines(
                result.events,
                result.scene?.round ?? scene.round,
                orphaned.messages
            ),
        };

    const dismissed = dismissExpiredSummons(
        result.participants,
        result.scene?.round ?? scene.round,
        rules
    );

    if (dismissed.participants !== result.participants)
        result = {
            ...result,
            participants: dismissed.participants,
            events: [
                ...result.events,
                systemEvent(
                    result.scene?.round ?? scene.round,
                    lineText(dismissed.messages, '; ')
                ),
            ],
        };

    const reverted = revertExpiredTransforms(
        result.participants,
        result.scene?.round ?? scene.round,
        rules
    );

    if (reverted.participants !== result.participants)
        result = {
            ...result,
            participants: reverted.participants,
            events: [
                ...result.events,
                systemEvent(
                    result.scene?.round ?? scene.round,
                    lineText(reverted.messages, '; ')
                ),
            ],
        };

    const synced = syncAllGrantedAttacks(result.participants);

    if (synced !== result.participants)
        result = { ...result, participants: synced };

    if (!map || (result.scene?.status ?? scene.status) !== BattleStatus.ACTIVE)
        return result;

    const placed = place
        ? placeParticipants(
              map,
              placeRevived(map, scene.participants, result.participants)
          )
        : result.participants;

    const participants = syncMapAuras(placed, map);

    return participants === result.participants
        ? result
        : { ...result, participants };
}
