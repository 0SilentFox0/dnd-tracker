import type { DamageKind } from '@/lib/utils/abilities/schema';
import type { AbilityEvent } from '@/types/abilities';

export function eventActorId(e: AbilityEvent): string | null {
    return 'actorId' in e ? e.actorId : null;
}

export function eventTargetIds(e: AbilityEvent): string[] {
    switch (e.type) {
        case 'attack':
        case 'hit':
        case 'kill':
        case 'lethalDamage':
        case 'miss':
        case 'damageTaken':
        case 'healed':
        case 'saveResolved':
        case 'moved':
        case 'reaction':
        case 'opportunity':
            return [e.targetId];
        case 'spellCast':
            return e.targetIds;
        case 'bonusAction':
        case 'action':
            return e.targetIds?.length ? e.targetIds : [e.actorId];
        default:
            return [];
    }
}

export function eventAttackKind(e: AbilityEvent | null): DamageKind | null {
    if (!e) return null;

    if (e.type === 'attack' || e.type === 'hit' || e.type === 'miss')
        return e.attackKind;

    if (e.type === 'reaction') return e.attackKind ?? null;

    return e.type === 'spellCast' ? 'magic' : null;
}

export function eventSpellRoll(e: AbilityEvent): number | undefined {
    return e.type === 'spellCast' ? e.roll : undefined;
}

export function eventDamage(e: AbilityEvent): number | undefined {
    if (e.type === 'damageTaken' || e.type === 'healed') return e.amount;

    if (e.type === 'reaction') return e.damage;

    return e.type === 'hit' || e.type === 'spellCast' ? e.damage : undefined;
}
