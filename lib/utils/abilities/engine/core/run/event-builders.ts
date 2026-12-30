import type { AbilityKey } from '@/lib/constants/abilities';
import type { Degree } from '@/lib/utils/battle/common/degree';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const hpPool = (p: BattleParticipant): number =>
    p.combatStats.currentHp + p.combatStats.tempHp;

export function damageTakenEvent(a: {
    actorId: string | null;
    targetId: string;
    amount: number;
    damageType?: string;
    damageTypes?: readonly string[];
}): AbilityEvent | null {
    if (a.amount <= 0) return null;

    return {
        type: 'damageTaken',
        actorId: a.actorId,
        targetId: a.targetId,
        amount: a.amount,
        ...(a.damageType && { damageType: a.damageType }),
        ...(a.damageTypes && { damageTypes: a.damageTypes }),
    };
}

export function healedEvent(a: {
    actorId: string | null;
    targetId: string;
    amount: number;
    fromSpell?: boolean;
}): AbilityEvent | null {
    if (a.amount <= 0) return null;

    return {
        type: 'healed',
        actorId: a.actorId,
        targetId: a.targetId,
        amount: a.amount,
        ...(a.fromSpell && { fromSpell: true as const }),
    };
}

export function saveResolvedEvent(a: {
    actorId: string | null;
    targetId: string;
    ability: AbilityKey;
    success: boolean;
    degree?: Degree;
}): AbilityEvent {
    return {
        type: 'saveResolved',
        actorId: a.actorId,
        targetId: a.targetId,
        ability: a.ability,
        success: a.success,
        ...(a.degree !== undefined && { degree: a.degree }),
    };
}

export function movedEvent(a: {
    actorId: string | null;
    targetId: string;
    forced: boolean;
}): AbilityEvent {
    return {
        type: 'moved',
        actorId: a.actorId,
        targetId: a.targetId,
        forced: a.forced,
    };
}
