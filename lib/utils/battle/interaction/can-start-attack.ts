import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { economyOf } from '@/lib/utils/battle/economy/access';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export function canStartAttack(
    p: BattleParticipant | null,
    rules: Ruleset
): p is BattleParticipant {
    return (
        !!p &&
        (p.battleData.attacks ?? []).length > 0 &&
        (economyOf(rules).canBegin(p, { kind: 'main', use: 'attack' }) ||
            canAttackFromPool(p))
    );
}
