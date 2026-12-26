import {
    damageTakenEvent,
    hpPool,
} from '@/lib/utils/abilities/engine/core/event-builders';
import type {
    DamageConsequencesInput,
    DamageConsequencesResult,
} from '@/lib/utils/battle/damage/consequences';
import type { AbilityEvent } from '@/types/abilities';

/** One `damageTaken` per creature the blow hurt: the target, with what it kept, and its guardian */
export function damageEvents(
    { before, after }: Pick<DamageConsequencesInput, 'before' | 'after'>,
    { taken, guard }: Pick<DamageConsequencesResult, 'taken' | 'guard'>,
    source: {
        actorId: string | null;
        damageType?: string;
        damageTypes?: readonly string[];
    }
): AbilityEvent[] {
    const lost = hpPool(before) - hpPool(after);

    const hurt = [
        {
            targetId: before.basicInfo.id,
            amount: Math.min(lost, taken ?? lost),
        },
        ...(guard ? [{ targetId: guard.id, amount: guard.lost }] : []),
    ];

    return hurt.flatMap((h) => damageTakenEvent({ ...source, ...h }) ?? []);
}
