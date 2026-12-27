import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { availableActions } from '@/lib/utils/battle/participant/restricted-actions';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export function canStartAttack(
    p: BattleParticipant | null,
    rules: Ruleset
): p is BattleParticipant {
    return (
        !!p &&
        (p.battleData.attacks ?? []).length > 0 &&
        (availableActions(p, rules) > 0 || canAttackFromPool(p))
    );
}
