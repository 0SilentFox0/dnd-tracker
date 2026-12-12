import { activeModeWithConfig } from './registry';

import type { BattleMapConfig } from '@/types/battle-grid';

export function modeWalls(
    map: BattleMapConfig | null | undefined
): readonly string[] {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.walls?.({
            config: active.config,
            map: active.map,
        }) ?? []
    );
}
