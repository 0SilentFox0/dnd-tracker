import { tickDots } from './dot-tick';
import { finishTurnEffects } from './end-turn-cleanup';
import { beforeAdvanceHooks, runTurnHooks } from './hooks';
import { runAdvanceTurnLoop } from './run-advance-turn-loop';
import { applyVictoryCompletion } from './turn-helpers';
import { resetTurnState } from './turn-state';

import { joinLines, textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    replaceParticipant,
    takesTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/usage';
import { tickReload } from '@/lib/utils/battle/ammo';
import {
    emitAndSettle,
    saveResolvedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { pruneExpiredMapEffects } from '@/lib/utils/battle/fog/sensors';
import { logFields } from '@/lib/utils/battle/log/lines';
import {
    actionsPerTurnPool,
    setExtraActionPool,
} from '@/lib/utils/battle/participant/helpers';
import {
    dropBattleFlag,
    reserveOf,
} from '@/lib/utils/battle/participant/reserve';
import { regurgitateAtTurnEnd } from '@/lib/utils/battle/participant/swallow';
import {
    resetSceneState,
    sceneResetPatch,
} from '@/lib/utils/battle/scene-state';
import { zoneTurnEnd } from '@/lib/utils/battle/spell/zone-schedule';
import type { BattleSceneState, ScenePatch } from '@/lib/utils/battle/store';
import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface AdvanceTurnInput {
    rng?: () => number;
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    scene: BattleSceneState;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    hold?: boolean;
}

export interface AdvanceTurnOutput {
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    scene: ScenePatch;
    actions: BattleAction[];
}

export interface AdvanceAfterRemovalInput extends AdvanceTurnInput {
    before: number;
}

export function advanceTurn(input: AdvanceTurnInput): AdvanceTurnOutput {
    return advanceFrom(input, false);
}

export function advanceAfterRemoval({
    before,
    scene,
    ...input
}: AdvanceAfterRemovalInput): AdvanceTurnOutput {
    return advanceFrom(
        {
            ...input,
            scene: {
                ...scene,
                turnIndex: before - 1,
                sceneState: resetSceneState(input.rules, scene.sceneState),
            },
        },
        true,
        scene.sceneState
    );
}

function clearDamageReductionUsed(
    order: BattleParticipant[]
): BattleParticipant[] {
    if (!order.some((p) => p.battleData.damageReductionUsed)) return order;

    return order.map((p) =>
        p.battleData.damageReductionUsed
            ? {
                  ...p,
                  battleData: { ...p.battleData, damageReductionUsed: undefined },
              }
            : p
    );
}

function advanceFrom(
    { participants, pending, scene, rng, map, rules, hold }: AdvanceTurnInput,
    skipEnding: boolean,
    persistedSceneState: SystemSlot | undefined = scene.sceneState
): AdvanceTurnOutput {
    const mapIn = map;

    let order = participants;

    const actions: BattleAction[] = [];

    const before = runTurnHooks(beforeAdvanceHooks(rules), {
        participants: order,
        scene,
        round: scene.round,
        rng: rng ?? Math.random,
        rules,
        map,
        run: runAbilities,
    });

    order = before.participants;
    actions.push(...(before.actions ?? []));

    const current0 = order[scene.turnIndex];

    if (before.messages.length > 0 && current0)
        actions.push(turnEndAction(current0, scene, before.messages));

    // a hook waits for a decision: the turn does not pass on
    if (before.pending)
        return {
            participants: order,
            pending,
            scene: {
                turnIndex: scene.turnIndex,
                round: scene.round,
                status: scene.status,
                ...sceneResetPatch(rules, persistedSceneState),
            },
            actions,
        };

    order = clearDamageReductionUsed(order);

    const ending =
        skipEnding || before.skipTurn ? undefined : order[scene.turnIndex];

    if (ending)
        order = replaceParticipant(order, setExtraActionPool(ending, 0));

    if (ending && takesTurn(ending, scene.round)) {
        const ended = runAbilities(
            order,
            { type: 'turnEnd', actorId: ending.basicInfo.id },
            { round: scene.round, rng: rng ?? Math.random, map, rules }
        );

        order = ended.participants;

        if (ended.messages.length > 0)
            actions.push(turnEndAction(ending, scene, ended.messages));

        const zoned = zoneTurnEnd({
            map,
            participants: order,
            actorId: ending.basicInfo.id,
            round: scene.round,
            rng: rng ?? Math.random,
            rules,
        });

        order = zoned.participants;
        map = zoned.map;

        if (zoned.messages.length > 0)
            actions.push(turnEndAction(ending, scene, zoned.messages));

        const tickCtx = {
            round: scene.round,
            rng: rng ?? Math.random,
            map,
            rules,
        };

        const endDots = tickDots(
            order,
            ending.basicInfo.id,
            { tick: 'turnEnd' },
            tickCtx
        );

        order = endDots.participants;

        if (endDots.messages.length > 0)
            actions.push(turnEndAction(ending, scene, endDots.messages));

        const spat = regurgitateAtTurnEnd(order, tickCtx);

        order = spat.participants;

        if (spat.messages.length > 0)
            actions.push(turnEndAction(ending, scene, spat.messages));

        const finished = finishTurnEffects(
            findParticipant(order, ending.basicInfo.id) ?? ending,
            {
                participants: order,
                rules,
                rng: rng ?? Math.random,
                round: scene.round,
                map,
            }
        );

        order = applyRollUses(
            replaceParticipant(order, tickReload(finished.participant)),
            finished.rollUses,
            scene.round
        );

        const saveCtx = {
            round: scene.round,
            rng: rng ?? Math.random,
            map,
            rules,
        };

        for (const r of finished.saveResults) {
            const fired = emitAndSettle(
                order,
                saveResolvedEvent({
                    actorId: r.sourceId ?? null,
                    targetId: ending.basicInfo.id,
                    ability: r.ability,
                    success: r.success,
                }),
                saveCtx
            );

            if (fired) {
                order = fired.participants;

                if (fired.messages.length > 0)
                    actions.push(turnEndAction(ending, scene, fired.messages));
            }

            if (r.success) continue;

            const failed = tickDots(
                order,
                ending.basicInfo.id,
                { tick: 'failedSave', anchorId: r.effectId },
                saveCtx
            );

            order = failed.participants;

            if (failed.messages.length > 0)
                actions.push(turnEndAction(ending, scene, failed.messages));
        }

        if (finished.messages.length > 0)
            actions.push(turnEndAction(ending, scene, finished.messages));

        if (finished.expired.length > 0)
            actions.push(
                turnEndAction(ending, scene, [
                    textRef('battleLog.turn.effectsEnded', {
                        names: joinLines(finished.expired, ', '),
                    }),
                ])
            );
    }

    const current = order[scene.turnIndex];

    const endingExtraTurn =
        !skipEnding && current?.battleData.extraTurnActive === true;

    if (endingExtraTurn) {
        order = order.map((p, i) =>
            i === scene.turnIndex
                ? {
                      ...p,
                      battleData: { ...p.battleData, extraTurnActive: false },
                  }
                : p
        );
    }

    const roundIsOver =
        endingExtraTurn ||
        !order
            .slice(scene.turnIndex + 1)
            .some((p) => takesTurn(p, scene.round));

    if (roundIsOver)
        order = order.map((p) =>
            p.battleData.airborne && p.actionFlags.hasExtraTurn
                ? {
                      ...p,
                      actionFlags: { ...p.actionFlags, hasExtraTurn: false },
                  }
                : p
        );

    const extraIndex = roundIsOver
        ? order.findIndex(
              (p) => takesTurn(p, scene.round) && p.actionFlags.hasExtraTurn
          )
        : -1;

    if (extraIndex >= 0) {
        const taker = order[extraIndex];

        order = order.map((p, i) =>
            i === extraIndex
                ? {
                      ...p,
                      actionFlags: {
                          hasUsedAction: false,
                          hasUsedBonusAction: false,
                          hasUsedReaction: false,
                          hasExtraTurn: false,
                      },
                      battleData: {
                          ...resetTurnState(p, {
                              rules,
                              keepLegendary: true,
                          }),
                          extraTurnActive: true,
                          pendingExtraActions: actionsPerTurnPool(p, order),
                      },
                  }
                : p
        );

        return {
            participants: order,
            pending,
            scene: {
                turnIndex: extraIndex,
                round: scene.round,
                status: scene.status,
                ...sceneResetPatch(rules, persistedSceneState),
                ...(map && map !== mapIn && { map }),
            },
            actions: [...actions, extraTurnAction(taker, scene)],
        };
    }

    const reserve = reserveOf(pending);

    const loop = runAdvanceTurnLoop({
        initiativeOrder: order,
        currentTurnIndex: endingExtraTurn ? order.length - 1 : scene.turnIndex,
        currentRound: scene.round,
        battleId: scene.id,
        currentBattleLogLength: scene.eventSeq + actions.length,
        pendingSummons: pending,
        rng,
        map,
        rules,
        hold,
    });

    const newLogEntries = [...loop.newLogEntries];

    const victory = applyVictoryCompletion({
        updatedInitiativeOrder: loop.updatedInitiativeOrder,
        battleStatus: scene.status,
        battleId: scene.id,
        nextRound: loop.nextRound,
        currentBattleLogLength: scene.eventSeq + actions.length,
        newLogEntries,
        reserve,
        rules,
        hold,
        getStateBeforeForEntry: () => undefined,
    });

    const newRound = loop.nextRound > scene.round;

    const participantsAfter = victory.updatedInitiativeOrder.map((p, i) =>
        p.battleData.revealPending &&
        (newRound || (i >= scene.turnIndex && i <= loop.nextTurnIndex))
            ? dropBattleFlag(p, 'revealPending')
            : p
    );

    const loopMap = loop.map ?? map;

    const prunedMap =
        newRound && loopMap
            ? pruneExpiredMapEffects(loopMap, loop.nextRound)
            : null;

    const nextMap = prunedMap ?? (loopMap !== mapIn ? loopMap : null);

    return {
        participants: participantsAfter,
        pending: loop.clearedPendingSummons ? reserve : pending,
        scene: {
            turnIndex: loop.nextTurnIndex,
            round: loop.nextRound,
            status: victory.finalStatus as BattleSceneState['status'],
            ...(victory.completedAt && { completedAt: victory.completedAt }),
            ...sceneResetPatch(rules, persistedSceneState),
            ...(nextMap && { map: nextMap }),
        },
        actions: [...actions, ...newLogEntries],
    };
}

function extraTurnAction(
    p: BattleParticipant,
    scene: BattleSceneState
): BattleAction {
    return {
        id: `extra-turn-${p.basicInfo.id}-${Date.now()}`,
        battleId: scene.id,
        round: scene.round,
        actionIndex: scene.eventSeq,
        timestamp: new Date(),
        actorId: p.basicInfo.id,
        actorName: p.basicInfo.name,
        actorSide: p.basicInfo.side,
        actionType: 'ability',
        targets: [],
        actionDetails: {},
        ...logFields(
            textRef('battleLog.turn.extraTurn', { name: p.basicInfo.name })
        ),
        hpChanges: [],
        isCancelled: false,
    };
}

function turnEndAction(
    p: BattleParticipant,
    scene: AdvanceTurnInput['scene'],
    messages: LogLine[]
): BattleAction {
    return {
        id: `triggers-turn-end-${p.basicInfo.id}-${Date.now()}`,
        battleId: scene.id,
        round: scene.round,
        actionIndex: 0,
        timestamp: new Date(),
        actorId: p.basicInfo.id,
        actorName: p.basicInfo.name,
        actorSide: p.basicInfo.side,
        actionType: 'ability',
        targets: [],
        actionDetails: {},
        ...logFields([textRef('battleLog.triggers.turnEnd'), ...messages]),
        hpChanges: [],
        isCancelled: false,
    };
}
