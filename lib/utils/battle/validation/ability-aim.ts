import { aimInRange } from '@/lib/utils/battle/grid/areas/template';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { modeAimHiddenText } from '@/lib/utils/battle/modes/engine';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export function assertAbilityAim(
    ability: ResolvedAbility,
    map: BattleMapConfig | null | undefined,
    actor: BattleParticipant,
    cell: GridPoint | undefined,
    rules: Ruleset
): GridPoint | undefined {
    if (!ability.aim || !map) return undefined;

    if (!cell) throw new BattleRuleError('invalid_target', REJECT.pickCell);

    if (
        cell.x < 0 ||
        cell.y < 0 ||
        cell.x >= map.cols ||
        cell.y >= map.rows ||
        !aimInRange(
            cellsOf(actor, gridOf(map)),
            cell,
            ability.aim.range,
            rules,
            gridOf(map)
        )
    ) {
        throw new BattleRuleError('invalid_target', REJECT.tooFar);
    }

    const hidden = modeAimHiddenText(map, actor, cell);

    if (hidden) throw ruleErrorOf('invalid_target', hidden);

    return cell;
}
