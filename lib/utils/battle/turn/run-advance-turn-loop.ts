import { berserkBonusOf, runBerserkTurn } from './berserk';

import { SYSTEM_ACTOR } from '@/lib/constants/battle';
import { joinLines, lineKey, textRef } from '@/lib/i18n/text-ref';
import {
    idleTurnIndex,
    isActive,
    sitsOutTurn,
    takesTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { pruneExpiredMapEffects } from '@/lib/utils/battle/fog/sensors';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import { reserveOf } from '@/lib/utils/battle/participant/reserve';
import { processTurnStart } from '@/lib/utils/battle/turn/enter-source-turn';
import { processStartOfRound } from '@/lib/utils/battle/turn/round-start';
import { skippedTurnAt } from '@/lib/utils/battle/turn/skipped-turn';
import { processEndOfTurn } from '@/lib/utils/battle/turn/turn-end';
import type { StartOfTurnResult } from '@/lib/utils/battle/turn/turn-start';
import { checkVictoryConditions } from '@/lib/utils/battle/turn/victory';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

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

interface LoopState {
    order: BattleParticipant[];
    index: number;
    round: number;
    map: BattleMapConfig | null;
    log: BattleAction[];
    attempts: number;
    clearedPendingSummons: boolean;
}

interface LoopEnv {
    battleId: string;
    logBase: number;
    pendingSummons: BattleParticipant[];
    rng: () => number;
    rules: Ruleset;
}

const stateBeforeForEntry = () => undefined;

function systemEntry(
    st: LoopState,
    env: LoopEnv,
    round: number,
    text: LogLine | LogLine[],
    tag: string,
    targets: BattleAction['targets'] = []
): BattleAction {
    return {
        id: `${tag}-${round}-${Date.now()}-${st.attempts}`,
        battleId: env.battleId,
        round,
        actionIndex: env.logBase + st.log.length,
        timestamp: new Date(),
        ...SYSTEM_ACTOR,
        actionType: 'ability',
        targets,
        actionDetails: {},
        ...logFields(text),
        hpChanges: [],
        isCancelled: false,
        stateBefore: stateBeforeForEntry(),
    };
}

function pushSitOut(
    st: LoopState,
    env: LoopEnv,
    p: BattleParticipant
): void {
    const { dormant, mazeWakeRound = 0 } = p.battleData;

    if (!dormant && mazeWakeRound <= st.round) return;

    st.log.push(
        systemEntry(
            st,
            env,
            st.round,
            textRef(
                dormant ? 'battleLog.turn.skipAsleep' : 'battleLog.turn.skipWaking',
                { name: p.basicInfo.name }
            ),
            'skip-asleep',
            [{ participantId: p.basicInfo.id, participantName: p.basicInfo.name }]
        )
    );
}

function roundTransition(
    st: LoopState,
    env: LoopEnv,
    previousRound: number
): void {
    const { rng } = env;

    const roundEnd = runAbilities(
        st.order,
        { type: 'roundEnd' },
        { round: previousRound, rng, map: st.map, rules: env.rules }
    );

    st.order = roundEnd.participants;

    if (roundEnd.messages.length > 0) {
        st.log.push(
            systemEntry(
                st,
                env,
                previousRound,
                [
                    textRef('battleLog.triggers.roundEnd', {
                        round: previousRound,
                    }),
                    ...roundEnd.messages,
                ],
                'triggers-round-end'
            )
        );
    }

    st.clearedPendingSummons = true;

    if (st.map) st.map = pruneExpiredMapEffects(st.map, st.round) ?? st.map;

    const roundResult = processStartOfRound(
        st.order,
        st.round,
        env.pendingSummons,
        rng,
        st.map,
        env.rules
    );

    st.order = roundResult.updatedInitiativeOrder;
    st.log.push(
        ...roundResult.hookMessages.map((text) =>
            systemEntry(st, env, st.round, text, 'round-hook')
        )
    );

    st.index = 0;

    if (roundResult.triggerMessages.length > 0) {
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                [
                    textRef('battleLog.triggers.roundStart', {
                        round: st.round,
                    }),
                    ...roundResult.triggerMessages,
                ],
                'triggers-round'
            )
        );
    }

    if (roundResult.psychology.lines.length > 0)
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                roundResult.psychology.lines,
                'psychology-round',
                roundResult.psychology.targets
            )
        );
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
        stateBefore: stateBeforeForEntry(),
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

export function runAdvanceTurnLoop(
    params: AdvanceTurnLoopParams
): AdvanceTurnLoopResult {
    const {
        initiativeOrder,
        currentTurnIndex,
        currentRound,
        battleId,
        currentBattleLogLength,
        pendingSummons,
        rng = Math.random,
    } = params;

    const st: LoopState = {
        order: [...initiativeOrder],
        index: currentTurnIndex,
        round: currentRound,
        map: params.map ?? null,
        log: [],
        attempts: 0,
        clearedPendingSummons: false,
    };

    const env: LoopEnv = {
        battleId,
        logBase: currentBattleLogLength,
        pendingSummons,
        rng,
        rules: params.rules,
    };

    const reserve = reserveOf(pendingSummons);

    const verdict = (order: BattleParticipant[]) =>
        checkVictoryConditions(order, reserve, params.rules, {
            hold: params.hold,
        });

    let activeParticipantFound = false;

    const maxAttempts = initiativeOrder.length * 2;

    while (!activeParticipantFound && st.attempts < maxAttempts) {
        st.attempts++;

        const turnTransition = processEndOfTurn(st.index, st.order, st.round, {
            rules: params.rules,
            rng,
        });

        if (turnTransition.participants) {
            st.order = turnTransition.participants;
            st.log.push(
                systemEntry(
                    st,
                    env,
                    st.round,
                    lineText(turnTransition.messages ?? [], '; '),
                    'death-saves'
                )
            );
        }

        turnTransition.sitOuts.forEach((p) => pushSitOut(st, env, p));

        const previousRound = st.round;

        st.index = turnTransition.nextTurnIndex;
        st.round = turnTransition.nextRound;

        if (st.round > previousRound) roundTransition(st, env, previousRound);

        let nextParticipant = st.order[st.index];

        if (!nextParticipant) break;

        const dyingRoll =
            st.round > previousRound
                ? skippedTurnAt(st.order, st.index, {
                      rules: params.rules,
                      rng,
                      round: st.round,
                  })
                : null;

        if (dyingRoll) {
            st.order = dyingRoll.participants;
            st.log.push(
                systemEntry(
                    st,
                    env,
                    st.round,
                    lineText(dyingRoll.messages, '; '),
                    'death-saves'
                )
            );

            nextParticipant = st.order[st.index];

            if (!isActive(nextParticipant)) continue;
        }

        if (sitsOutTurn(nextParticipant, st.round)) {
            pushSitOut(st, env, nextParticipant);

            if (!st.order.some((p) => takesTurn(p, st.round))) {
                st.index = idleTurnIndex(st.order);

                break;
            }

            continue;
        }

        const turnResult = processTurnStart(
            nextParticipant,
            st.round,
            st.order,
            rng,
            st.map,
            params.rules
        );

        st.order = turnResult.participants;

        if (turnResult.map) st.map = turnResult.map;

        startTurnEntries(st, env, turnResult, nextParticipant);

        const beforeAuto = verdict(st.order);

        if (beforeAuto.result) break;

        if (turnResult.skipTurn && !turnResult.pending) continue;

        if (turnResult.pending) {
            if (isActive(turnResult.participant)) activeParticipantFound = true;

            continue;
        }

        if (beforeAuto.awaiting) {
            if (!st.order.some(isActive)) break;

            if (isActive(turnResult.participant)) activeParticipantFound = true;

            continue;
        }

        const berserkBonus = berserkBonusOf(nextParticipant);

        const forcedAttack =
            turnResult.participant.battleData.forcedAction?.action ===
            'attackRandom';

        if (
            (berserkBonus !== undefined || forcedAttack) &&
            isActive(turnResult.participant)
        ) {
            const berserk = runBerserkTurn({
                participants: st.order,
                participantId: turnResult.participant.basicInfo.id,
                restrictedBy: nextParticipant,
                bonusPercent: forcedAttack ? 0 : (berserkBonus ?? 0),
                ...(forcedAttack && { pick: 'randomInReach' as const }),
                round: st.round,
                battleId,
                actionIndex: currentBattleLogLength + st.log.length,
                rng,
                map: st.map,
                rules: params.rules,
            });

            st.order = berserk.participants;
            st.log.push(
                ...berserk.actions.map((a, i) => ({
                    ...a,
                    actionIndex: currentBattleLogLength + st.log.length + i,
                    stateBefore: stateBeforeForEntry(),
                }))
            );

            if (verdict(st.order).result) break;

            continue;
        }

        if (isActive(turnResult.participant)) activeParticipantFound = true;

        if (verdict(st.order).result) break;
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
