import { withTurnResume } from './check-pause';
import { beforeAdvanceHooks, runTurnHooks } from './hooks';
import { runAdvanceTurnLoop } from './run-advance-turn-loop';
import { applyVictoryCompletion } from './turn-helpers';
import { resetTurnState } from './turn-state';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    resolvedAbilitiesOf,
    takesTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { resetUsage } from '@/lib/utils/abilities/engine/core/run/usage';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';
import { fireSettledChecks } from '@/lib/utils/battle/checks/settled';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { freshActionFlags } from '@/lib/utils/battle/economy/flags';
import { pruneExpiredMapEffects } from '@/lib/utils/battle/fog/sensors';
import { actionsPerTurnPool } from '@/lib/utils/battle/participant/helpers';
import {
    dropBattleFlag,
    reserveOf,
} from '@/lib/utils/battle/participant/presence/reserve';
import {
    resetSceneState,
    sceneResetPatch,
} from '@/lib/utils/battle/scene-state';
import { isSpellUsageKey } from '@/lib/utils/battle/spell/source/limits';
import type { BattleSceneState, ScenePatch } from '@/lib/utils/battle/store';
import {
    endTurnOf,
    turnEndAction,
    turnLogAction,
} from '@/lib/utils/battle/turn/end/turn-ending';
import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';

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
    const { participants, pending, scene } = input;

    if (!hasOpenChecks(participants)) return advanceFrom(input, false);

    // the turn passes after the last roll
    const { turnIndex, round, status } = scene;

    return {
        participants: withTurnResume(participants, turnIndex, 'advance'),
        pending,
        scene: { turnIndex, round, status },
        actions: [],
    };
}

/** The held turn of a berserker or a forced attacker: played now, then the initiative goes on. */
export function resumeForcedTurn(input: AdvanceTurnInput): AdvanceTurnOutput {
    const next = passTurn(input, {
        leavesExtraTurn: false,
        logLength: input.scene.eventSeq,
        resumeForced: true,
    });

    return {
        participants: next.participants,
        pending: next.pending ?? input.pending,
        scene: {
            ...next.scene,
            ...(next.map && next.map !== input.map && { map: next.map }),
        },
        actions: next.actions,
    };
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
                  battleData: {
                      ...p.battleData,
                      damageReductionUsed: undefined,
                  },
              }
            : p
    );
}

/** Legendary actions, `untilOwnTurn` and spells ("available from your turn") wait for `turnStart` */
function heldUntilOwnTurn(p: BattleParticipant): (key: string) => boolean {
    const held = new Set(
        resolvedAbilitiesOf(p)
            .filter((a) => a.limits?.legendaryCost || a.limits?.untilOwnTurn)
            .map((a) => a.key)
    );

    return (key) => held.has(key) || isSpellUsageKey(key);
}

/** "Once per turn" limits used off the own turn are free again as soon as any turn ends */
function restorePerTurnUses(order: BattleParticipant[]): BattleParticipant[] {
    return order.map((p) => {
        const restored = resetUsage(p, 'turn', heldUntilOwnTurn(p));

        return removeEffects(restored, (e) => !!e.turnUse).participant;
    });
}

function advanceFrom(
    input: AdvanceTurnInput,
    skipEnding: boolean,
    persistedSceneState: SystemSlot | undefined = input.scene.sceneState
): AdvanceTurnOutput {
    const { pending, scene, rules, map } = input;

    const rng = input.rng ?? Math.random;

    const before = runTurnHooks(beforeAdvanceHooks(rules), {
        participants: input.participants,
        scene,
        round: scene.round,
        rng,
        rules,
        map,
        run: runAbilities,
    });

    const actions: BattleAction[] = [...(before.actions ?? [])];

    const current = before.participants[scene.turnIndex];

    if (before.messages.length > 0 && current)
        actions.push(turnEndAction(current, scene, before.messages));

    const sceneState = sceneResetPatch(rules, persistedSceneState);

    // a hook waits for a decision: the turn does not pass on
    if (before.pending)
        return {
            participants: before.participants,
            pending,
            scene: {
                turnIndex: scene.turnIndex,
                round: scene.round,
                status: scene.status,
                ...sceneState,
            },
            actions,
        };

    const settled = fireSettledChecks(before.participants, {
        round: scene.round,
        rng,
        rules,
        map,
    });

    const actor = settled.participants[scene.turnIndex] ?? current;

    if (settled.messages.length > 0 && actor)
        actions.push({
            ...turnEndAction(actor, scene, settled.messages),
            id: `checks-${scene.eventSeq}`,
            actionIndex: scene.eventSeq + actions.length,
        });

    const order = clearDamageReductionUsed(settled.participants);

    const ending =
        skipEnding || before.skipTurn ? undefined : order[scene.turnIndex];

    const ended = ending
        ? endTurnOf(ending, order, scene, { rng, map, rules })
        : { participants: order, map, actions: [] };

    actions.push(...ended.actions);

    const extra = findExtraTurn(
        restorePerTurnUses(ended.participants),
        scene,
        skipEnding
    );

    const next = extra.taker
        ? takeExtraTurn(extra.participants, extra.taker, scene, rules)
        : passTurn(
              { ...input, participants: extra.participants, map: ended.map },
              {
                  leavesExtraTurn: extra.leaves,
                  logLength: scene.eventSeq + actions.length,
              }
          );

    const nextMap = next.map ?? ended.map;

    return {
        participants: next.participants,
        pending: next.pending ?? pending,
        scene: {
            ...next.scene,
            ...sceneState,
            ...(nextMap && nextMap !== map && { map: nextMap }),
        },
        actions: [...actions, ...next.actions],
    };
}

interface NextTurn {
    participants: BattleParticipant[];
    pending?: BattleParticipant[];
    scene: Pick<ScenePatch, 'turnIndex' | 'round' | 'status' | 'completedAt'>;
    map?: BattleMapConfig | null;
    actions: BattleAction[];
}

/** Extra turns come after everyone's turn of the round; `leaves` = the current turn is one of them. */
function findExtraTurn(
    participants: BattleParticipant[],
    { turnIndex, round }: BattleSceneState,
    skipEnding: boolean
): {
    participants: BattleParticipant[];
    leaves: boolean;
    taker?: BattleParticipant;
} {
    const leaves =
        !skipEnding &&
        participants[turnIndex]?.battleData.extraTurnActive === true;

    const order = leaves
        ? participants.map((p, i) =>
              i === turnIndex
                  ? {
                        ...p,
                        battleData: { ...p.battleData, extraTurnActive: false },
                    }
                  : p
          )
        : participants;

    const roundIsOver =
        leaves || !order.slice(turnIndex + 1).some((p) => takesTurn(p, round));

    if (!roundIsOver) return { participants: order, leaves };

    const grounded = order.map((p) =>
        p.battleData.airborne && p.actionFlags.hasExtraTurn
            ? {
                  ...p,
                  actionFlags: { ...p.actionFlags, hasExtraTurn: false },
              }
            : p
    );

    return {
        participants: grounded,
        leaves,
        taker: grounded.find(
            (p) => takesTurn(p, round) && p.actionFlags.hasExtraTurn
        ),
    };
}

function takeExtraTurn(
    order: BattleParticipant[],
    taker: BattleParticipant,
    scene: BattleSceneState,
    rules: Ruleset
): NextTurn {
    const turnIndex = order.indexOf(taker);

    return {
        participants: order.map((p, i) =>
            i === turnIndex
                ? economyOf(rules).reset(
                      {
                          ...p,
                          actionFlags: freshActionFlags(),
                          battleData: {
                              ...resetTurnState(p, {
                                  rules,
                                  keepLegendary: true,
                              }),
                              extraTurnActive: true,
                              extraTurnRound: scene.round,
                          },
                      },
                      {
                          rules,
                          lost: [],
                          extra: actionsPerTurnPool(p, order),
                          writePool: true,
                      }
                  )
                : p
        ),
        scene: { turnIndex, round: scene.round, status: scene.status },
        actions: [extraTurnAction(taker, scene)],
    };
}

function passTurn(
    { participants, pending, scene, rng, map, rules, hold }: AdvanceTurnInput,
    from: {
        leavesExtraTurn: boolean;
        logLength: number;
        resumeForced?: boolean;
    }
): NextTurn {
    const reserve = reserveOf(pending);

    const loop = runAdvanceTurnLoop({
        initiativeOrder: participants,
        currentTurnIndex: from.leavesExtraTurn
            ? participants.length - 1
            : scene.turnIndex,
        currentRound: scene.round,
        battleId: scene.id,
        currentBattleLogLength: from.logLength,
        pendingSummons: pending,
        rng,
        map,
        rules,
        hold,
        resumeForced: from.resumeForced,
    });

    const newLogEntries = [...loop.newLogEntries];

    const victory = applyVictoryCompletion({
        updatedInitiativeOrder: loop.updatedInitiativeOrder,
        battleStatus: scene.status,
        battleId: scene.id,
        nextRound: loop.nextRound,
        currentBattleLogLength: from.logLength,
        newLogEntries,
        reserve,
        rules,
        hold,
        getStateBeforeForEntry: () => undefined,
    });

    const newRound = loop.nextRound > scene.round;

    const nextMap = loop.map ?? map;

    return {
        participants: victory.updatedInitiativeOrder.map((p, i) =>
            p.battleData.revealPending &&
            (newRound || (i >= scene.turnIndex && i <= loop.nextTurnIndex))
                ? dropBattleFlag(p, 'revealPending')
                : p
        ),
        ...(loop.clearedPendingSummons && { pending: reserve }),
        scene: {
            turnIndex: loop.nextTurnIndex,
            round: loop.nextRound,
            status: victory.finalStatus as BattleSceneState['status'],
            ...(victory.completedAt && { completedAt: victory.completedAt }),
        },
        map:
            newRound && nextMap
                ? (pruneExpiredMapEffects(nextMap, loop.nextRound) ?? nextMap)
                : nextMap,
        actions: newLogEntries,
    };
}

const extraTurnAction = (
    p: BattleParticipant,
    scene: BattleSceneState
): BattleAction =>
    turnLogAction(p, scene, {
        id: 'extra-turn',
        actionIndex: scene.eventSeq,
        lines: textRef('battleLog.turn.extraTurn', { name: p.basicInfo.name }),
    });
