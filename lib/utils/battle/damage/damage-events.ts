import {
    damageTakenEvent,
    hpPool,
} from '@/lib/utils/abilities/engine/core/run/event-builders';
import type { DamageConsequencesInput } from '@/lib/utils/battle/damage/consequences';
import type { AbilityEvent } from '@/types/abilities';

/** The `damageTaken` of the creature the blow hurt; empty when it lost nothing */
export function damageEvents(
    { before, after }: Pick<DamageConsequencesInput, 'before' | 'after'>,
    source: {
        actorId: string | null;
        damageType?: string;
        damageTypes?: readonly string[];
    }
): AbilityEvent[] {
    const event = damageTakenEvent({
        ...source,
        targetId: before.basicInfo.id,
        amount: hpPool(before) - hpPool(after),
    });

    return event ? [event] : [];
}
