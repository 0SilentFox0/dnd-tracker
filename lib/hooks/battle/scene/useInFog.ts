'use client';

import { useCallback } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/useBattleScene';
import { hiddenByFog } from '@/lib/utils/battle/validation/hidden-by-fog';
import type { BattleParticipant } from '@/types/battle';

/** Enemies of `actor` hidden by the fog: no picker offers them, the server answers them like unknown ids */
export function useInFog(actor: BattleParticipant | null) {
    const {
        battle: { map, mapState },
        viewer: { isDM },
    } = useBattleSceneData();

    return useCallback(
        (target: BattleParticipant) =>
            !!actor && hiddenByFog({ map, mapState, isDM }, actor, target),
        [actor, map, mapState, isDM]
    );
}
