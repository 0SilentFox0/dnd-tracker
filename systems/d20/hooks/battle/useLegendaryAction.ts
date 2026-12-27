'use client';

import { useMemo } from 'react';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
    useSpellsByIds,
} from '@/lib/hooks/systems-kit';
import { legendaryOp } from '@/systems/d20/api/battle';
import { legendaryChoices } from '@/systems/d20/rules/legendary/choices';
import type { BattleParticipant } from '@/types/battle';
import type { LegendaryOption } from '@/types/battle/legendary';

export function useLegendaryAction(participant: BattleParticipant) {
    const { battle, turn, campaignId } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const current = turn.current ?? undefined;

    const { data: spells } = useSpellsByIds(
        campaignId,
        participant.battleData.resolvedAbilities.flatMap((a) =>
            a.perform?.kind === 'spell' ? [a.perform.spellId] : []
        )
    );

    const choices = useMemo(
        () =>
            legendaryChoices({
                participant,
                current,
                battle,
                spellName: (id) => spells?.find((s) => s.id === id)?.name,
            }),
        [participant, current, battle, spells]
    );

    const run = async (option: LegendaryOption) => {
        try {
            await actions.system.mutateAsync(
                legendaryOp({
                    participantId: participant.basicInfo.id,
                    option,
                })
            );
        } catch {
            return false;
        }

        return true;
    };

    return {
        legendary: participant.battleData.legendary,
        choices,
        run,
        isPending: isSystemActionPending(status, 'legendary'),
    };
}
