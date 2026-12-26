'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/systems-kit';
import { mountedOp } from '@/systems/wfrp/api/battle';
import { mountCandidates } from '@/systems/wfrp/rules/combat/movement/mounts';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

export const useBattleEdition = () =>
    editionOf(useBattleSceneData().battle.rules);

export function useMountedSwitch(participant: BattleParticipant) {
    const { battle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const id = participant.basicInfo.id;

    return {
        available: editionOf(battle.rules).actionsModel === 'canon',
        mountId: wfrpState(participant).mounted?.mountId ?? '',
        mounts: mountCandidates(battle.initiativeOrder, participant).map(
            (p) => ({ id: p.basicInfo.id, name: p.basicInfo.name })
        ),
        isPending: isSystemActionPending(status, 'mounted'),
        set: (mountId?: string) =>
            actions.system.mutate(mountedOp(id, mountId)),
    };
}
