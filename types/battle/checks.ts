import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';

/** A check in a participant's queue; the numbers are already counted */
export interface PendingCheck {
    id: string;
    /** Whose ability it is; the one who holds the entry rolls */
    ownerId: string;
    abilityKey: string;
    /** Kept only for an ability that may be gone by the time of the roll */
    fallback?: ResolvedAbility;
    effectIndex: number;
    event: AbilityEvent;
    round: number;
    depth: number;
    dice: string;
    bonus: number;
    atLeast: number;
}
