'use client';

import { type Dispatch, useEffect, useEffectEvent } from 'react';

import { useCritPause } from '@/lib/hooks/battle/attack/useCritPause';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useSubmitTicket } from '@/lib/hooks/common/useSubmitTicket';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    type AttackFlowAction,
    type AttackFlowState,
    attackPayload,
    effectiveD20,
    strikeMode,
} from '@/lib/utils/battle/flows';
import {
    attackResultsOf,
    buildAttackResultFx,
    canSeeExactStats,
} from '@/lib/utils/battle/view';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const FAIL_TEXT = textRef('battleWizards.attack.failed');

interface AttackSubmitInput {
    attacker: BattleParticipant | null;
    attack: BattleAttack | null;
    flow: { state: AttackFlowState; dispatch: Dispatch<AttackFlowAction> };
    onDone?: () => void;
}

function resultFx(
    {
        scene,
        state,
        attack,
        order,
    }: {
        scene: ReturnType<typeof useBattleSceneData>;
        state: AttackFlowState;
        attack: BattleAttack | null;
        order: BattleParticipant[];
    },
    {
        results,
        log,
        seen,
        attackerId,
    }: {
        results: ReturnType<typeof attackResultsOf>;
        log: NonNullable<ReturnType<typeof scene.readBattle>>['battleLog'];
        seen: Set<number>;
        attackerId: string;
    }
) {
    const current = scene.readBattle();

    const strike = state.strikes[0];

    return buildAttackResultFx({
        results,
        log: log ?? [],
        seen,
        attackerId,
        d20: effectiveD20(strike, strikeMode(state, strike)),
        weapon: attack?.name,
        nameOf: (id) =>
            order.find((p) => p.basicInfo.id === id)?.basicInfo.name ?? '',
        exactOf: (id) => {
            const target = (current?.initiativeOrder ?? order).find(
                (p) => p.basicInfo.id === id
            );

            return !!target && canSeeExactStats(target, scene.viewer);
        },
        knowledge: current?.knowledge,
    });
}

export function useAttackSubmit({
    attacker,
    attack,
    flow: { state, dispatch },
    onDone,
}: AttackSubmitInput) {
    const scene = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { result } = useBattleSceneChrome();

    const order = scene.battle.initiativeOrder;

    const finish = (attackerId: string, seen: Set<number>, live: boolean) => {
        const current = scene.readBattle();

        const log = current?.battleLog ?? [];

        const results = attackResultsOf(
            log,
            seen,
            attackerId,
            current?.initiativeOrder ?? order,
            state.strikes
        );

        if (live) dispatch({ type: 'SUCCESS', results });

        result.show(
            resultFx(
                { scene, state, attack, order },
                { results, log, seen, attackerId }
            )
        );

        onDone?.();
    };

    const settle = (
        attackerId: string,
        seen: Set<number>,
        live: boolean = true
    ) => {
        try {
            finish(attackerId, seen, live);
        } catch (e) {
            if (live)
                dispatch({
                    type: 'FAIL',
                    error: e instanceof Error ? e.message : FAIL_TEXT,
                });
        }
    };

    const pauseCrit = useCritPause({
        waiting: state.waitingCrit,
        actorId: attacker?.basicInfo.id,
        onResolved: (seen) => attacker && settle(attacker.basicInfo.id, seen),
        onCancelled: () =>
            dispatch({
                type: 'FAIL',
                error: textRef('battleWizards.critCancelled'),
            }),
    });

    const ticket = useSubmitTicket(state.step);

    const send = useEffectEvent(async () => {
        if (!attacker) return;

        const current = ticket();

        const seen = new Set(
            (scene.battle.battleLog ?? []).map((e) => e.actionIndex)
        );

        let res: Awaited<ReturnType<typeof actions.attack.mutateAsync>>;

        try {
            res = await actions.attack.mutateAsync(
                attackPayload(state, attacker.basicInfo.id)
            );
        } catch (e) {
            if (current())
                dispatch({
                    type: 'FAIL',
                    error: e instanceof Error ? e.message : FAIL_TEXT,
                });

            return;
        }

        if (res?.pendingChoice) {
            if (!current()) return;

            pauseCrit(seen);
            dispatch({ type: 'WAIT_CRIT' });

            return;
        }

        settle(attacker.basicInfo.id, seen, current());
    });

    useEffect(() => {
        if (state.step === 'submitting') void send();
    }, [state.step]);
}
