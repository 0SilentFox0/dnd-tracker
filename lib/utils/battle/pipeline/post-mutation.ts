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
import { sweepDeadZones } from '@/lib/utils/battle/spell/zone-triggers';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import {
    battleActionToEvent,
    type NewBattleEvent,
    systemEvent,
} from '@/lib/utils/battle/store';
import {
    currentMapOf,
    playMapOf,
} from '@/lib/utils/battle/store/current-map';
import { dismissExpiredSummons } from '@/lib/utils/battle/summon/dismiss';
import { revertExpiredTransforms } from '@/lib/utils/battle/transform/revert';
import {
    checkVictoryConditions,
    completeBattle,
} from '@/lib/utils/battle/turn/victory';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapState,
} from '@/types/battle-grid';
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

/** A battle that ends by itself holds no scene state and no open choice, like one the DM ends */
export function withoutSceneStateOnEnd(
    before: BattleSceneState,
    result: MutationResult
): MutationResult {
    if (
        result.scene?.status !== BattleStatus.COMPLETED ||
        before.status === BattleStatus.COMPLETED
    )
        return result;

    const { sceneState, pendingChoice } = applyScenePatch(before, result.scene);

    if (!sceneState && !pendingChoice) return result;

    return {
        ...result,
        scene: {
            ...result.scene,
            ...(sceneState && { sceneState: null }),
            ...(pendingChoice && { pendingChoice: null }),
        },
    };
}

const withLines = (
    events: NewBattleEvent[],
    round: number,
    lines: LogLine[]
): NewBattleEvent[] =>
    lines.length > 0
        ? [...events, systemEvent(round, lineText(lines, '; '))]
        : events;

const withStep = (
    result: MutationResult,
    round: number,
    step: { participants: BattleParticipant[]; messages: LogLine[] }
): MutationResult =>
    step.participants === result.participants
        ? result
        : {
              ...result,
              participants: step.participants,
              events: withLines(result.events, round, step.messages),
          };

export function withPlacement(
    map: BattleMapConfig | null,
    scene: {
        status: BattleStatus;
        round: number;
        participants: BattleParticipant[];
    },
    result: MutationResult,
    place: boolean,
    rules: Ruleset,
    mapState?: BattleMapState | null
): MutationResult {
    const round = () => result.scene?.round ?? scene.round;

    const keep = (participants: BattleParticipant[]) => {
        if (participants !== result.participants)
            result = { ...result, participants };
    };

    keep(clearFallenEffects(result.participants, rules));

    const barred = ruleSystemOf(rules).magic.sustain.dropBarred?.(
        result.participants,
        rules
    );

    if (barred) result = withStep(result, round(), barred);

    result = withStep(
        result,
        round(),
        dismissExpiredSummons(result.participants, round(), rules)
    );

    result = withStep(
        result,
        round(),
        revertExpiredTransforms(result.participants, round(), rules)
    );

    // after the dismissals: a creature that has just vanished neither holds, carries nor helps anybody
    keep(
        dropSourceDown(
            dropAbsentHelp(
                dropOrphanedEngulf(
                    clearFallenEffects(result.participants, rules)
                )
            )
        )
    );

    result = withStep(
        result,
        round(),
        actionsOf(rules).releaseInvalidGrapples(
            result.participants,
            playMapOf(result.scene, map, mapState)
        )
    );

    // before anybody is placed: a dead wall or barrier takes no cell
    const zoneless = sweepDeadZones(
        currentMapOf(result.scene, map),
        result.participants,
        rules
    );

    if (zoneless)
        result = { ...result, scene: { ...result.scene, map: zoneless } };

    result = withStep(
        result,
        round(),
        settleReturns(
            scene.participants,
            result.participants,
            playMapOf(result.scene, map, mapState),
            cellFeetOf(rules)
        )
    );

    keep(sweepOrphanedAnchored(result.participants));

    const currentMap = currentMapOf(result.scene, map);

    const sensorless =
        currentMap &&
        dropDeadSensors(
            currentMap,
            result.participants,
            ruleSystemOf(rules).magic.sustain.anchorLive
        );

    if (sensorless)
        result = { ...result, scene: { ...result.scene, map: sensorless } };

    result = withStep(
        result,
        round(),
        ruleSystemOf(rules).magic.sustain.dropOrphaned(
            result.participants,
            sensorless || currentMap,
            round()
        )
    );

    const synced = syncAllGrantedAttacks(result.participants);

    if (synced !== result.participants)
        result = { ...result, participants: synced };

    const settledMap = playMapOf(result.scene, map, mapState);

    if (
        !settledMap ||
        (result.scene?.status ?? scene.status) !== BattleStatus.ACTIVE
    )
        return result;

    const placed = place
        ? placeParticipants(
              settledMap,
              placeRevived(
                  settledMap,
                  scene.participants,
                  result.participants
              )
          )
        : result.participants;

    const participants = syncMapAuras(placed, settledMap);

    return participants === result.participants
        ? result
        : { ...result, participants };
}
