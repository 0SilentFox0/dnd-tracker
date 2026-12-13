'use client';

import { useEffect, useMemo, useReducer, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { BattleStatus } from '@/lib/constants/battle';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { turnStartDue, turnStartOutcome } from '@/lib/hooks/battle/turn/turn-start-check';
import { readAutoEndTurn } from '@/lib/hooks/battle/turn/useAutoEndTurnSetting';
import type { TurnGateControls } from '@/lib/hooks/battle/types';
import { useConfirm } from '@/lib/hooks/common';
import { coreActionsOn } from '@/lib/utils/battle/actions/access';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import {
    initialTurnFlow,
    TURN_SKIP_MS,
    turnFlow,
    type TurnGateOutcome,
} from '@/lib/utils/battle/flows';
import { checkReturnToStart } from '@/lib/utils/battle/grid';
import { modeMovementLeft } from '@/lib/utils/battle/modes/engine';
import {
    canCastBonusSpell,
    turnExhausted,
    turnRestrictionLines,
} from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';

type BonusSpell = Parameters<typeof canCastBonusSpell>[1][number];

export function usePlayerTurn(
    participant: BattleParticipant,
    bonusSpells: BonusSpell[] = []
) {
    const t = useTranslations('battle.notify');

    const { battle, readBattle } = useBattleSceneData();

    const { actions: sceneActions } = useBattleSceneActions();

    const { actionEconomy } = useBattleRules();

    const confirm = useConfirm();

    const [state, dispatch] = useReducer(turnFlow, initialTurnFlow, (s) =>
        turnFlow(s, {
            type: 'BEGIN',
            gated: turnStartDue(battle, participant.basicInfo.id),
        })
    );

    const id = participant.basicInfo.id;

    const gateResult = state.gateResult ?? turnStartOutcome(battle, id);

    const skipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const lifetime = useRef<AbortController | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        lifetime.current = controller;

        return () => {
            if (skipTimer.current) clearTimeout(skipTimer.current);

            controller.abort();
        };
    }, []);

    const { map, initiativeOrder } = battle;

    const canReturn =
        !!map &&
        !participant.battleData.reserved &&
        checkReturnToStart(map, initiativeOrder, participant).ok;

    const canReturnNow = () => {
        const latest = readBattle();

        const me = latest?.initiativeOrder.find((p) => p.basicInfo.id === id);

        return (
            !!latest?.map &&
            !!me &&
            !me.battleData.reserved &&
            checkReturnToStart(latest.map, latest.initiativeOrder, me).ok
        );
    };

    const fresh = () =>
        readBattle()
            ?.initiativeOrder.find((p) => p.basicInfo.id === id) ?? participant;

    const { mutate: move } = sceneActions.move;

    const returnToStart = () => {
        const to = participant.battleData.turnStartPosition;

        if (to) move({ participantId: id, to, returnToStart: true });
    };

    const endTurn = async () => {
        if (!participant.actionFlags.hasUsedAction && gateResult !== 'skip') {
            const ok = await confirm({
                title: t('endTurnTitle'),
                description: t('endTurnDescription'),
                confirmLabel: t('endTurnConfirm'),
                signal: lifetime.current?.signal,
            });

            if (!ok) return;
        }

        try {
            await sceneActions.nextTurn.mutateAsync({});
        } catch {
            return;
        }

        dispatch({ type: 'END' });
    };

    const actions = {
        afterAction: () => {
            if (readBattle()?.status !== BattleStatus.ACTIVE) return;

            if (!readAutoEndTurn()) return;

            const me = fresh();

            if (
                turnExhausted(me, bonusSpells, battle.rules, {
                    canReturn: canReturnNow(),
                    coreActions: coreActionsOn(battle.rules),
                    bonusAction: actionEconomy.bonusAction,
                    round: battle.currentRound,
                    movementLeft: modeMovementLeft(battle.map, me),
                })
            )
                dispatch({ type: 'EXHAUSTED' });
        },
        stay: () => dispatch({ type: 'STAY' }),
        endTurn,
    };

    const wasReturnable = useRef(canReturn);

    const { position } = participant.battleData;

    const positionKey = position ? `${position.x},${position.y}` : '';

    const lastPosition = useRef(positionKey);

    useEffect(() => {
        const returned = wasReturnable.current && !canReturn;

        const moved = lastPosition.current !== positionKey;

        wasReturnable.current = canReturn;
        lastPosition.current = positionKey;

        if (returned || moved) actions.afterAction();
    });

    const strikeAndReturn = { available: canReturn, run: returnToStart };

    const sceneRef = useRef({ readBattle, actions: sceneActions });

    sceneRef.current = { readBattle, actions: sceneActions };

    const gate = useMemo<TurnGateControls>(
        () => ({
            get signal() {
                return lifetime.current?.signal;
            },
            resolve: (result: TurnGateOutcome) =>
                dispatch({ type: 'GATE_RESULT', result }),
            skipTurn: () => {
                const live = sceneRef.current;

                // the version is pinned now: if the DM passes the turn first, the timer gets 409 instead of skipping the next player
                const expectedVersion = live.readBattle()?.version;

                skipTimer.current = setTimeout(
                    () =>
                        live.actions.nextTurn.mutate(
                            { expectedVersion },
                            { onError: () => dispatch({ type: 'RECOVER' }) }
                        ),
                    TURN_SKIP_MS
                );
            },
        }),
        []
    );

    const restrictions = turnRestrictionLines(
        participant,
        battle.initiativeOrder
    );

    return {
        phase: state.phase,
        restrictions,
        gateResult,
        gate,
        status: {
            actionUsed: participant.actionFlags.hasUsedAction,
            attackLeft: canAttackFromPool(participant),
            bonusAvailable: !participant.actionFlags.hasUsedBonusAction,
            bonusSpellReady: canCastBonusSpell(participant, bonusSpells),
            skipped: gateResult === 'skip',
            exhausted: turnExhausted(participant, bonusSpells, battle.rules, {
                canReturn,
                coreActions: coreActionsOn(battle.rules),
                bonusAction: actionEconomy.bonusAction,
                round: battle.currentRound,
                movementLeft: modeMovementLeft(battle.map, participant),
            }),
        },
        actions,
        strikeAndReturn,
    };
}
