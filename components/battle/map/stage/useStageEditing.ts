import { useMemo } from 'react';

import type { BattleMapEditing } from '../battle-map-types';
import type { MapStageEditing } from '../map-stage-types';

/** The part of the editing state the stage draws; stable while its fields are, so the memoised stage can skip. */
export function useStageEditing(editing: BattleMapEditing): MapStageEditing {
    const {
        art,
        clickableBlocked,
        showBlocked,
        mode = null,
        look = null,
        edges = null,
        doors = null,
        doorLocks,
        dmView,
        lightViewers,
        showDefaultBackground,
        fog,
    } = editing;

    return useMemo(
        () => ({
            art,
            clickableBlocked,
            showBlocked,
            mode,
            look,
            edges,
            doors,
            doorLocks,
            dmView,
            lightViewers,
            showDefaultBackground,
            fogActive: !!fog?.active,
            fog,
        }),
        [
            clickableBlocked,
            showBlocked,
            mode,
            look,
            edges,
            doors,
            doorLocks,
            dmView,
            lightViewers,
            showDefaultBackground,
            fog,
            art,
        ]
    );
}
