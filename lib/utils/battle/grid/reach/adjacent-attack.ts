import { AttackType } from '@/lib/constants/battle';
import { isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { isAdjacentOnMap } from '@/lib/utils/battle/grid/reach/adjacency';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function isAdjacentAttack(
    attacker: BattleParticipant,
    target: BattleParticipant,
    attack: BattleAttack,
    map?: BattleMapConfig | null
): boolean {
    return isOnMap(attacker) && isOnMap(target)
        ? isAdjacentOnMap(map, attacker, target)
        : attack.type === AttackType.MELEE;
}
