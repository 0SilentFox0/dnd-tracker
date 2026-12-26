'use client';

import { useTranslations } from 'next-intl';

import { usePageHidden } from '@/lib/hooks/common';
import {
    isSystemActionPending,
    type TurnGateControls,
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneStatus,
    useFxEnabled,
} from '@/lib/hooks/systems-kit';
import {
    moraleCheckOp,
    type MoraleCheckResponse,
} from '@/systems/morale/api/battle';
import { afterMoraleDice } from '@/systems/morale/hooks/morale-dice';
import { moraleResultFx } from '@/systems/morale/rules/check/result-fx';
import { effectiveMorale } from '@/systems/morale/rules/effective-morale';
import { moraleOutcome } from '@/systems/morale/rules/turn/outcome';
import type { BattleParticipant } from '@/types/battle';

export function useMoraleRoll(
    participant: BattleParticipant,
    gate: TurnGateControls
) {
    const t = useTranslations('battleMorale');

    const { readBattle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const isPending = isSystemActionPending(
        useBattleSceneStatus(),
        'morale-check'
    );

    const { result: resultFx, toast } = useBattleSceneChrome();

    const fx = useFxEnabled();

    const hidden = usePageHidden();

    const fxActive = fx.enabled && !hidden;

    const roll = async (d10: number) => {
        if (isPending) return;

        let res;

        try {
            res = (await actions.system.mutateAsync(
                moraleCheckOp({
                    participantId: participant.basicInfo.id,
                    d10Roll: d10,
                })
            )) as Partial<MoraleCheckResponse> | undefined;
        } catch {
            return;
        }

        const result = moraleOutcome(res?.moraleResult);

        gate.resolve(result);

        const base = {
            name: participant.basicInfo.name,
            d10,
            morale: effectiveMorale(
                participant,
                readBattle()?.initiativeOrder ?? []
            ).value,
        };

        if (fxActive && result !== 'none') {
            const { signal } = gate;

            await afterMoraleDice(signal);

            if (signal?.aborted) return;
        }

        if (result === 'extra')
            resultFx.show(moraleResultFx({ outcome: result, ...base }));
        else if (result === 'skip') {
            resultFx.show(moraleResultFx({ outcome: result, ...base }));

            gate.skipTurn();
        } else
            toast.show(
                t('unchanged', { name: participant.basicInfo.name, d10 })
            );
    };

    return { roll, isPending };
}
