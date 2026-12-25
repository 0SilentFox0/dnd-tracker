import type { ScenePatch } from '@/lib/utils/battle/store/types';
import type { BattleMapConfig } from '@/types/battle-grid';

/** The map as a result leaves it: an absent `map` in the patch is "unchanged", `null` is "removed". */
export const currentMapOf = (
    patch: ScenePatch | undefined,
    before: BattleMapConfig | null
): BattleMapConfig | null => (patch?.map !== undefined ? patch.map : before);
