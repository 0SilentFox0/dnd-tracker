import { useMemo } from 'react';

import type { MapStageEditing } from '../map-stage-types';

import { withoutUnseenHazards } from '@/lib/utils/battle/fog/unseen-hazards';
import type { BattleMapConfig } from '@/types/battle-grid';

/** The map without the hazards this viewer does not see: the clouds are not opaque */
export function useSeenMap(
    map: BattleMapConfig,
    { fog, dmView }: Pick<MapStageEditing, 'fog' | 'dmView'>
): BattleMapConfig {
    const visible =
        fog && !dmView && fog.mode !== 'off' ? fog.visible : undefined;

    return useMemo(
        () => (visible ? withoutUnseenHazards(map, visible) : map),
        [map, visible]
    );
}
