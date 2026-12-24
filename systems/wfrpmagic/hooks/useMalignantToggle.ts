'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle';
import { malignantOp } from '@/systems/wfrp/api/battle-magic';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

export function useMalignantToggle(participant: BattleParticipant) {
    const { battle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const on = wfrpState(participant).malignant === true;

    return {
        available: editionOf(battle.rules).magicModel === 'canon5e',
        on,
        isPending: isSystemActionPending(status, 'malignant'),
        toggle: () =>
            actions.system.mutate(malignantOp(participant.basicInfo.id, !on)),
    };
}
