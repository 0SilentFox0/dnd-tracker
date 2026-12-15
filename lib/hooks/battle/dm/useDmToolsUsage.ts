'use client';

import { useMemo } from 'react';

import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/useBattleScene';
import { hasLegendaryActions } from '@/lib/utils/battle/actions/legendary-options';
import { toolsInUse } from '@/lib/utils/battle/dm-tools';
import { fogModeOf } from '@/lib/utils/battle/fog/participant-visibility';
import { activeModeWithConfig } from '@/lib/utils/battle/modes';

export function useDmToolsUsage() {
    const { battle, roster, dmControl } = useBattleSceneData();

    const { lair } = useBattleRules();

    const { map, mapState } = battle;

    return useMemo(() => {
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
            hasLegendary: fielded.some(hasLegendaryActions),
            hasLair: fielded.some((p) => lair.present(p)),
            reserveCount: roster.reserve.length,
            hasControlled: dmControl.id !== null,
            hasMotion: !!map?.motion,
            hasMoveColor: !!map?.moveColor,
            modeActive: !!activeModeWithConfig(map),
        });
    }, [map, mapState, roster, lair, dmControl.id]);
}
