'use client';

import { useEffect, useReducer, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { turnStartDue, turnStartOutcome } from '@/lib/hooks/battle/turn/turn-start-check';
import {
    hasAction,
    mainLeftOf,
    turnStatus,
} from '@/lib/hooks/battle/turn/turn-status';
import { readAutoEndTurn } from '@/lib/hooks/battle/turn/useAutoEndTurnSetting';
import { useTurnGate } from '@/lib/hooks/battle/turn/useTurnGate';
import { useConfirm } from '@/lib/hooks/common';
import { coreActionsOn } from '@/lib/utils/battle/actions/access';
import {
    initialTurnFlow,
    turnFlow,
} from '@/lib/utils/battle/flows';
import { checkReturnToStart } from '@/lib/utils/battle/grid';
import { modeMovementLeft } from '@/lib/utils/battle/modes/engine';
import {
    turnExhausted,
    turnRestrictionLines,
} from '@/lib/utils/battle/view';
import type { TurnSpell } from '@/lib/utils/battle/view/dock/tile-economy';
import type { BattleParticipant } from '@/types/battle';

export function usePlayerTurn(
    participant: BattleParticipant,
    bonusSpells: TurnSpell[] = [],
    spells: TurnSpell[] = bonusSpells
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

    const { gate, lifetime } = useTurnGate(
        { readBattle, actions: sceneActions },
        dispatch
    );

    const { map, initiativeOrder, rules } = battle;

    const canReturn =
        !!map &&
        !participant.battleData.reserved &&
        checkReturnToStart(map, initiativeOrder, participant, rules).ok;

    const canReturnNow = () => {
        const latest = readBattle();

        const me = latest?.initiativeOrder.find((p) => p.basicInfo.id === id);

        if (!latest?.map || !me || me.battleData.reserved) return false;

        const { map, initiativeOrder: order } = latest;

        return checkReturnToStart(map, order, me, latest.rules).ok;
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
        if (hasAction(participant, rules) && gateResult !== 'skip') {
            const left = mainLeftOf(participant, rules);

            const ok = await confirm({
                title: t('endTurnTitle'),
                description:
                    left === undefined
                        ? t('endTurnDescription')
                        : t('endTurnActionsLeft', { n: left }),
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

    const exhaustedOf = (p: BattleParticipant, canReturnHere: boolean) =>
        turnExhausted(p, bonusSpells, battle.rules, {
            canReturn: canReturnHere,
            coreActions: coreActionsOn(battle.rules),
            bonusAction: actionEconomy.bonusAction,
            round: battle.currentRound,
            spells,
            map: battle.map,
            movementLeft: modeMovementLeft(battle.map, p),
        });

    const actions = {
        afterAction: () => {
            if (readBattle()?.status !== BattleStatus.ACTIVE) return;

            if (!readAutoEndTurn()) return;

            if (exhaustedOf(fresh(), canReturnNow()))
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

    const restrictions = turnRestrictionLines(
        participant,
        battle.initiativeOrder,
        battle.rules
    );

    return {
        phase: state.phase,
        restrictions,
        gateResult,
        gate,
        status: {
            ...turnStatus(participant, {
                rules,
                spells,
                bonusSpells,
                round: battle.currentRound,
                map: battle.map,
                bonusAction: actionEconomy.bonusAction,
            }),
            skipped: gateResult === 'skip',
            exhausted: exhaustedOf(participant, canReturn),
        },
        actions,
        strikeAndReturn,
    };
}
