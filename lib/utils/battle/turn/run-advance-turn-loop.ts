import { runBerserkTurn } from './berserk';
import { withTurnResume } from './check-pause';
import { berserkBonusOf } from './free-turn';
import type { LoopEnv, LoopState } from './loop-state';

import { joinLines, lineKey, textRef } from '@/lib/i18n/translate/text-ref';
import {
    idleTurnIndex,
    isActive,
    sitsOutTurn,
    takesTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';
import { fireSettledChecks } from '@/lib/utils/battle/checks/settled';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import { reserveOf } from '@/lib/utils/battle/participant/presence/reserve';
import { skippedTurnAt } from '@/lib/utils/battle/turn/end/skipped-turn';
import { processEndOfTurn } from '@/lib/utils/battle/turn/end/turn-end';
import { roundTransition } from '@/lib/utils/battle/turn/round/round-transition';
import { pushSitOut } from '@/lib/utils/battle/turn/sit-out-entry';
import { processTurnStart } from '@/lib/utils/battle/turn/start/enter-source-turn';
import type { StartOfTurnResult } from '@/lib/utils/battle/turn/start/turn-start';
import { systemEntry } from '@/lib/utils/battle/turn/system-entry';
import { checkVictoryConditions } from '@/lib/utils/battle/turn/victory/victory';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';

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
    /** The turn at the current index was held for checks: play its forced part first */
    resumeForced?: boolean;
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

    // temporary HP may have taken it all
    const hpChange = (oldHp: number, newHp: number): BattleAction['hpChanges'] =>
        oldHp === newHp
            ? []
            : [
                  {
                      participantId: participant.basicInfo.id,
                      participantName: participant.basicInfo.name,
                      oldHp,
                      newHp,
                      change: oldHp - newHp,
                  },
              ];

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
                hpChanges: hpChange(before.combatStats.currentHp, dotHpAfter),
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
                hpChanges: hpChange(hazard.hpBefore, hazardHpAfter),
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

    const current = st.order[st.index];

    // nothing forced holds them any more: the turn stays theirs
    let settled =
        !!params.resumeForced &&
        (!(current && playForcedTurn(st, env, current, current)) ||
            !!verdict(st.order).result ||
            holdForChecks(st));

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

    // the server waits for the people who have to roll
    if (hasOpenChecks(st.order)) {
        st.order = withTurnResume(
            st.order,
            st.index,
            started.skipTurn ? 'advance' : 'forced'
        );

        return true;
    }

    const active = isActive(started.participant);

    if (started.pending) return active;

    if (started.skipTurn) return false;

    if (awaiting) return active || !st.order.some(isActive);

    const forced = active && playForcedTurn(st, env, next, started.participant);

    if (!forced) return active || !!verdict(st.order).result;

    return !!verdict(st.order).result || holdForChecks(st);
}

/** A forced attack opened a check: the turn ends after the answer. */
function holdForChecks(st: LoopState): boolean {
    if (!hasOpenChecks(st.order)) return false;

    st.order = withTurnResume(st.order, st.index, 'advance');

    return true;
}

/** For turns that end inside the loop; `advanceTurn` does it for the one it was called on */
function reportChecks(st: LoopState, env: LoopEnv): void {
    const fired = fireSettledChecks(st.order, {
        round: st.round,
        rules: env.rules,
        rng: env.rng,
        map: st.map,
    });

    st.order = fired.participants;

    if (fired.messages.length)
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                lineText(fired.messages, '; '),
                'checks'
            )
        );
}

/** Ends the turn at `st.index` and moves to the next one; true when a round has passed. */
function leaveTurn(st: LoopState, env: LoopEnv): boolean {
    reportChecks(st, env);

    const left = processEndOfTurn(st.index, st.order, st.round, {
        rules: env.rules,
        rng: env.rng,
    });

    if (left.participants) st.order = left.participants;

    if (left.messages?.length)
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                lineText(left.messages, '; '),
                'turn-end'
            )
        );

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
            'turn-skipped'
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
