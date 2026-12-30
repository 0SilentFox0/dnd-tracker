'use client';

import { type Dispatch, useEffect, useEffectEvent } from 'react';
import { useTranslations } from 'next-intl';

import { useCritPause } from '@/lib/hooks/battle/attack/useCritPause';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useSubmitTicket } from '@/lib/hooks/common/useSubmitTicket';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    type SpellFlowAction,
    type SpellFlowState,
    spellPayload,
} from '@/lib/utils/battle/flows';
import {
    buildSpellResultFx,
    castDetailsOf,
    castSavesOf,
    wasCountered,
} from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

type HpChanges = Parameters<typeof buildSpellResultFx>[1];

interface SpellCastSubmitInput {
    caster: BattleParticipant | null;
    selected: BookSpell | null;
    flow: { state: SpellFlowState; dispatch: Dispatch<SpellFlowAction> };
    cast: { free: boolean; legendaryKey?: string; finishLong: boolean };
    onDone?: () => void;
}

export function useSpellCastSubmit({
    caster,
    selected,
    flow: { state, dispatch },
    cast,
    onDone,
}: SpellCastSubmitInput) {
    const scene = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { result } = useBattleSceneChrome();

    const t = useTranslations('battleWizards.spell');

    const finish = (changes: HpChanges, seen: Set<number>, live = true) => {
        if (live) dispatch({ type: 'SUCCESS' });

        result.show(
            buildSpellResultFx(
                selected?.name ?? t('fallbackName'),
                changes,
                state.targetIds.length,
                caster
                    ? castDetailsOf(
                          scene.readBattle()?.battleLog ?? [],
                          seen,
                          caster.basicInfo.id
                      )
                    : undefined,
                !!caster &&
                    wasCountered(
                        scene.readBattle()?.battleLog ?? [],
                        seen,
                        caster.basicInfo.id
                    ),
                caster
                    ? castSavesOf(
                          scene.readBattle()?.battleLog ?? [],
                          seen,
                          caster.basicInfo.id
                      )
                    : undefined
            )
        );
        onDone?.();
    };

    const pauseCrit = useCritPause({
        waiting: state.waitingCrit,
        actorId: caster?.basicInfo.id,
        onResolved: (seen) => {
            const log = scene.readBattle()?.battleLog ?? [];

            finish(
                log
                    .filter(
                        (e) =>
                            !seen.has(e.actionIndex) &&
                            e.actorId === caster?.basicInfo.id
                    )
                    .flatMap((e) => e.hpChanges ?? []),
                seen
            );
        },
        onCancelled: () =>
            dispatch({
                type: 'FAIL',
                error: textRef('battleWizards.critCancelled'),
            }),
    });

    const ticket = useSubmitTicket(state.step);

    const send = useEffectEvent(async () => {
        if (!caster) return;

        const current = ticket();

        const seen = new Set(
            (scene.battle.battleLog ?? []).map((e) => e.actionIndex)
        );

        try {
            const res = await actions.castSpell.mutateAsync({
                ...spellPayload(state),
                ...(cast.free && { free: true }),
                ...(cast.legendaryKey !== undefined && {
                    legendaryKey: cast.legendaryKey,
                }),
                ...(cast.finishLong &&
                    caster.battleData.pendingCast && {
                        castingRounds:
                            caster.battleData.pendingCast.remainingRounds,
                    }),
            });

            if (res?.pendingChoice) {
                if (!current()) return;

                pauseCrit(seen);
                dispatch({ type: 'WAIT_CRIT' });

                return;
            }

            finish(res?.hpChanges ?? [], seen, current());
        } catch (e) {
            if (!current()) return;

            dispatch({
                type: 'FAIL',
                error:
                    e instanceof Error
                        ? e.message
                        : textRef('battleWizards.spell.failed'),
            });
        }
    });

    useEffect(() => {
        if (state.step === 'submitting') void send();
    }, [state.step]);
}
