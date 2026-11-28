import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import type { BattleParticipant } from '@/types/battle';

export function canStartAttack(
    p: BattleParticipant | null
): p is BattleParticipant {
    return (
        !!p &&
        (p.battleData.attacks ?? []).length > 0 &&
        (!p.actionFlags.hasUsedAction ||
            (p.battleData.pendingExtraActions ?? 0) > 0 ||
            canAttackFromPool(p))
    );
}
