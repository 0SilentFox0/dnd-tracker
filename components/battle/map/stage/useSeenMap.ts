import { useMemo } from 'react';

import type { MapStageEditing } from '../map-stage-types';

import { withoutUnseenHazards } from '@/lib/utils/battle/fog/unseen-hazards';
import type { BattleMapConfig } from '@/types/battle-grid';

type Seeing = Pick<MapStageEditing, 'fog' | 'dmView'>;

/** The cells out of the fog; undefined when nothing hides them from this viewer. */
export const seenCellsOf = ({
    fog,
    dmView,
}: Seeing): ReadonlySet<string> | undefined =>
    fog && !dmView && fog.mode !== 'off' ? fog.visible : undefined;

/** The map without the hazards this viewer does not see: the clouds are not opaque */
export function useSeenMap(
    map: BattleMapConfig,
    editing: Seeing
): BattleMapConfig {
    const visible = seenCellsOf(editing);

    return useMemo(
        () => (visible ? withoutUnseenHazards(map, visible) : map),
        [map, visible]
    );
}
