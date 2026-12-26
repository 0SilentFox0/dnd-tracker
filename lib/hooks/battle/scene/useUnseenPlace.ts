'use client';

import { useCallback } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { unseenPlaceReason } from '@/lib/utils/battle/validation/unseen-place';
import type { BattleParticipant } from '@/types/battle';

/** Why `actor` cannot pick an enemy the party does not see: no picker offers it, the server answers it like an unknown id */
export function useUnseenPlace(actor: BattleParticipant | null) {
    const {
        battle: { map, mapState, initiativeOrder: participants },
        viewer: { isDM },
    } = useBattleSceneData();

    return useCallback(
        (target: BattleParticipant) =>
            actor &&
            unseenPlaceReason(
                { map, mapState, participants, isDM },
                actor,
                target
            ),
        [actor, map, mapState, participants, isDM]
    );
}
