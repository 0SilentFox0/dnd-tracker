import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { coverAcBonus } from '@/lib/utils/battle/grid/reach/line-of-fire';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export type CoverOrigin = BattleParticipant | GridPoint[];

/** Terrain cover of `target` against a spell or an effect that comes from `origin`; 0 in systems that count it for weapons only */
export function effectCover(
    { map, rules }: { map?: BattleMapConfig | null; rules: Ruleset },
    origin: CoverOrigin,
    target: BattleParticipant
): 0 | 2 | 5 {
    if (
        !map?.terrain ||
        !isOnMap(target) ||
        !ruleSystemOf(rules).combat.coverVsEffects?.(rules)
    )
        return 0;

    const grid = gridOf(map);

    const from = Array.isArray(origin)
        ? origin
        : isOnMap(origin)
          ? cellsOf(origin, grid)
          : [];

    return coverAcBonus(map, from, cellsOf(target, grid));
}
