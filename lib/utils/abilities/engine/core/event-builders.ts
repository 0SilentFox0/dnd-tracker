import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const hpPool = (p: BattleParticipant): number =>
    p.combatStats.currentHp + p.combatStats.tempHp;

export function damageTakenEvent(a: {
    actorId: string | null;
    targetId: string;
    amount: number;
    damageType?: string;
}): AbilityEvent | null {
    if (a.amount <= 0) return null;

    return {
        type: 'damageTaken',
        actorId: a.actorId,
        targetId: a.targetId,
        amount: a.amount,
        ...(a.damageType && { damageType: a.damageType }),
    };
}

export function healedEvent(a: {
    actorId: string | null;
    targetId: string;
    amount: number;
}): AbilityEvent | null {
    if (a.amount <= 0) return null;

    return {
        type: 'healed',
        actorId: a.actorId,
        targetId: a.targetId,
        amount: a.amount,
    };
}
