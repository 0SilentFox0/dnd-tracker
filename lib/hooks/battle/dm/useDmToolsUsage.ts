'use client';

import { useMemo } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import {
    type DmToolId,
    type ParticipantToolRef,
    participantToolsOf,
    toolsInUse,
} from '@/lib/utils/battle/dm-tools';
import { fogModeOf } from '@/lib/utils/battle/fog/participant-visibility';
import { activeModeWithConfig } from '@/lib/utils/battle/modes';

/** `moduleTools`: the `participantTools` slot, which hooks cannot read themselves */
export function useDmToolsUsage(
    moduleTools: readonly ParticipantToolRef[] | undefined
) {
    const { battle, roster, dmControl } = useBattleSceneData();

    const { map, mapState } = battle;

    const inUse = useMemo(() => {
        const fielded = [...roster.allies, ...roster.enemies];

        return toolsInUse({
            hasFog: fogModeOf({ map, fog: mapState?.fog }) !== 'off',
            hasEdges: !!(
                map?.walls?.length ||
                map?.bars?.length ||
                Object.keys(map?.doors ?? {}).length
            ),
            hasSpellZones: Object.keys(map?.spellZones ?? {}).length > 0,
            hasBarrier: Object.values(map?.terrain ?? {}).some(
                (cell) => cell.kind === 'barrier'
            ),
            moduleTools: fielded.flatMap((p) =>
                participantToolsOf(moduleTools ?? [], p).map((tool) => tool.id)
            ),
            reserveCount: roster.reserve.length,
            hasControlled: dmControl.id !== null,
            hasMotion: !!map?.motion,
            hasMoveColor: !!map?.moveColor,
            modeActive: !!activeModeWithConfig(map),
        });
    }, [map, mapState, roster, moduleTools, dmControl.id]);

    // the roster changes with every delta, the set of tools in use seldom does
    const key = [...inUse].join(' ');

    return useMemo(
        () => new Set(key ? key.split(' ') : []) as ReadonlySet<DmToolId>,
        [key]
    );
}
