'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/systems-kit';
import { editionOf } from '@/systems/wfrp/rules/public';
import { malignantOp } from '@/systems/wfrpmagic/api/battle';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

export function useMalignantToggle(participant: BattleParticipant) {
    const { battle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const on = magicState(participant).malignant === true;

    return {
        available: editionOf(battle.rules).magicModel === 'canon5e',
        on,
        isPending: isSystemActionPending(status, 'malignant'),
        toggle: () =>
            actions.system.mutate(malignantOp(participant.basicInfo.id, !on)),
    };
}
