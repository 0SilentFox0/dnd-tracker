import { berserkBonusOf, runBerserkTurn } from './berserk';
import type { LoopEnv, LoopState } from './loop-state';
import { roundTransition } from './round-transition';

import { joinLines, lineKey, textRef } from '@/lib/i18n/text-ref';
import {
    idleTurnIndex,
    isActive,
    sitsOutTurn,
    takesTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import { reserveOf } from '@/lib/utils/battle/participant/reserve';
import { processTurnStart } from '@/lib/utils/battle/turn/enter-source-turn';
import { pushSitOut } from '@/lib/utils/battle/turn/sit-out-entry';
import { skippedTurnAt } from '@/lib/utils/battle/turn/skipped-turn';
import { systemEntry } from '@/lib/utils/battle/turn/system-entry';
import { processEndOfTurn } from '@/lib/utils/battle/turn/turn-end';
import type { StartOfTurnResult } from '@/lib/utils/battle/turn/turn-start';
import { checkVictoryConditions } from '@/lib/utils/battle/turn/victory';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface AdvanceTurnLoopParams {
    initiativeOrder: BattleParticipant[];
    currentTurnIndex: number;
    currentRound: number;
    battleId: string;
    currentBattleLogLength: number;
    pendingSummons: BattleParticipant[];
    rng?: () => number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    hold?: boolean;
}

export interface AdvanceTurnLoopResult {
    updatedInitiativeOrder: BattleParticipant[];
    nextTurnIndex: number;
    nextRound: number;
    newLogEntries: BattleAction[];
    clearedPendingSummons: boolean;
    map?: BattleMapConfig;
}

function startTurnEntries(
    st: LoopState,
    env: LoopEnv,
    turnResult: StartOfTurnResult,
    before: BattleParticipant
): void {
    const { participant } = turnResult;

    const actor = {
        actorId: participant.basicInfo.id,
        actorName: participant.basicInfo.name,
        actorSide: participant.basicInfo.side,
    };

    const entry = (
        tag: string,
        fields: Pick<
            BattleAction,
            'actionType' | 'actionDetails' | 'hpChanges'
        > &
            Partial<Pick<BattleAction, 'resultText' | 'log'>>
    ): BattleAction => ({
        id: `${tag}-${st.index}-${Date.now()}-${st.attempts}`,
        battleId: env.battleId,
        round: st.round,
        actionIndex: env.logBase + st.log.length,
        timestamp: new Date(),
        ...actor,
        targets: [],
        isCancelled: false,
        stateBefore: undefined,
        resultText: '',
        ...fields,
    });

    if (turnResult.rechargeMessages.length > 0) {
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                lineText(turnResult.rechargeMessages, '; '),
                'spell-recharge'
            )
        );
    }

    const dotHpAfter =
        turnResult.hazard?.hpBefore ?? participant.combatStats.currentHp;

    if (turnResult.damageMessages.length > 0) {
        st.log.push(
            entry('turn', {
                actionType: 'end_turn',
                actionDetails: {
                    damageRolls: turnResult.damageMessages.map(() => ({
                        dice: 'DOT',
                        results: [],
                        total: 0,
                        damageType: 'dot',
                    })),
                },
                ...logFields(lineText(turnResult.damageMessages, '; ')),
                hpChanges: [
                    {
                        participantId: participant.basicInfo.id,
                        participantName: participant.basicInfo.name,
                        oldHp: before.combatStats.currentHp,
                        newHp: dotHpAfter,
                        change: before.combatStats.currentHp - dotHpAfter,
                    },
                ],
            })
        );
    }

    const hazard = turnResult.hazard;

    const hazardHpAfter = participant.combatStats.currentHp;

    if (hazard) {
        st.log.push(
            entry('hazard', {
                actionType: 'ability',
                actionDetails: {
                    hazard: {
                        label: hazard.label,
                        damageType: hazard.damageType,
                        damage: hazard.damage,
                    },
                    damageRolls: [
                        {
                            dice: '',
                            results: [],
                            total: hazard.damage,
                            damageType: hazard.damageType,
                        },
                    ],
                },
                ...logFields(hazard.message),
                hpChanges: [
                    {
                        participantId: participant.basicInfo.id,
                        participantName: participant.basicInfo.name,
                        oldHp: hazard.hpBefore,
                        newHp: hazardHpAfter,
                        change: hazard.hpBefore - hazardHpAfter,
                    },
                ],
            })
        );
    }

    if (turnResult.expiredEffects.length > 0) {
        st.log.push(
            entry('effects', {
                actionType: 'ability',
                actionDetails: {
                    appliedEffects: turnResult.expiredEffects.map((name) => ({
                        id: lineKey(name),
                        name,
                        duration: 0,
                    })),
                },
                ...logFields(
                    textRef('battleLog.turn.effectsEndedCap', {
                        names: joinLines(turnResult.expiredEffects, ', '),
                    })
                ),
                hpChanges: [],
            })
        );
    }

    if (turnResult.abilityMessages.length > 0) {
        st.log.push(
            entry('triggers-turn', {
                actionType: 'ability',
                actionDetails: {},
                ...logFields([
                    textRef('battleLog.triggers.turnStart'),
                    ...turnResult.abilityMessages,
                ]),
                hpChanges: [],
            })
        );
    }
}

type Verdict = (
    order: BattleParticipant[]
) => ReturnType<typeof checkVictoryConditions>;

export function runAdvanceTurnLoop(
    params: AdvanceTurnLoopParams
): AdvanceTurnLoopResult {
    const { initiativeOrder, pendingSummons, rules, hold } = params;

    const st: LoopState = {
        order: [...initiativeOrder],
        index: params.currentTurnIndex,
        round: params.currentRound,
        map: params.map ?? null,
        log: [],
        attempts: 0,
        clearedPendingSummons: false,
    };

    const env: LoopEnv = {
        battleId: params.battleId,
        logBase: params.currentBattleLogLength,
        pendingSummons,
        rng: params.rng ?? Math.random,
        rules,
    };

    const reserve = reserveOf(pendingSummons);

    const verdict: Verdict = (order) =>
        checkVictoryConditions(order, reserve, rules, { hold });

    const maxAttempts = initiativeOrder.length * 2;

    let settled = false;

    while (!settled && st.attempts < maxAttempts) {
        st.attempts++;
        settled = passTurnOnce(st, env, verdict);
    }

    return {
        updatedInitiativeOrder: st.order,
        nextTurnIndex: st.index,
        nextRound: st.round,
        newLogEntries: st.log,
        clearedPendingSummons: st.clearedPendingSummons,
        ...(st.map && st.map !== params.map && { map: st.map }),
    };
}

/** One step of the initiative; true when someone can act or the battle is decided. */
function passTurnOnce(st: LoopState, env: LoopEnv, verdict: Verdict): boolean {
    const newRound = leaveTurn(st, env);

    if (!st.order[st.index]) return true;

    if (newRound && !survivesSkippedTurn(st, env)) return false;

    const next = st.order[st.index];

    if (sitsOutTurn(next, st.round)) {
        pushSitOut(st, env, next);

        if (st.order.some((p) => takesTurn(p, st.round))) return false;

        st.index = idleTurnIndex(st.order);

        return true;
    }

    const started = processTurnStart(
        next,
        st.round,
        st.order,
        env.rng,
        st.map,
        env.rules
    );

    st.order = started.participants;

    if (started.map) st.map = started.map;

    startTurnEntries(st, env, started, next);

    const { result, awaiting } = verdict(st.order);

    if (result) return true;

    const active = isActive(started.participant);

    if (started.pending) return active;

    if (started.skipTurn) return false;

    if (awaiting) return active || !st.order.some(isActive);

    const forced = active && playForcedTurn(st, env, next, started.participant);

    return (active && !forced) || !!verdict(st.order).result;
}

/** Ends the turn at `st.index` and moves to the next one; true when a round has passed. */
function leaveTurn(st: LoopState, env: LoopEnv): boolean {
    const left = processEndOfTurn(st.index, st.order, st.round, {
        rules: env.rules,
        rng: env.rng,
    });

    if (left.participants) {
        st.order = left.participants;
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                lineText(left.messages ?? [], '; '),
                'death-saves'
            )
        );
    }

    left.sitOuts.forEach((p) => pushSitOut(st, env, p));

    const previousRound = st.round;

    st.index = left.nextTurnIndex;
    st.round = left.nextRound;

    if (st.round <= previousRound) return false;

    roundTransition(st, env, previousRound);

    return true;
}

function survivesSkippedTurn(st: LoopState, env: LoopEnv): boolean {
    const skipped = skippedTurnAt(st.order, st.index, {
        rules: env.rules,
        rng: env.rng,
        round: st.round,
    });

    if (!skipped) return true;

    st.order = skipped.participants;
    st.log.push(
        systemEntry(
            st,
            env,
            st.round,
            lineText(skipped.messages, '; '),
            'death-saves'
        )
    );

    return isActive(st.order[st.index]);
}

/** Berserk and a forced attack play the turn themselves; false when neither holds the participant. */
function playForcedTurn(
    st: LoopState,
    env: LoopEnv,
    before: BattleParticipant,
    participant: BattleParticipant
): boolean {
    const berserkBonus = berserkBonusOf(before);

    const forcedAttack =
        participant.battleData.forcedAction?.action === 'attackRandom';

    if (berserkBonus === undefined && !forcedAttack) return false;

    const berserk = runBerserkTurn({
        participants: st.order,
        participantId: participant.basicInfo.id,
        restrictedBy: before,
        bonusPercent: forcedAttack ? 0 : (berserkBonus ?? 0),
        ...(forcedAttack && { pick: 'randomInReach' as const }),
        round: st.round,
        battleId: env.battleId,
        actionIndex: env.logBase + st.log.length,
        rng: env.rng,
        map: st.map,
        rules: env.rules,
    });

    st.order = berserk.participants;
    st.log.push(
        ...berserk.actions.map((a, i) => ({
            ...a,
            actionIndex: env.logBase + st.log.length + i,
            stateBefore: undefined,
        }))
    );

    return true;
}
