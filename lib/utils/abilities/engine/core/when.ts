import {
    type ConditionContext,
    conditionEventForTarget,
    evaluateCondition,
} from '@/lib/utils/abilities/registry/conditions';
import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';
import { emittersFor } from '@/lib/utils/battle/vision/light-sources';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

// without an event the creature under test stands as the actor, so `actorIsEnemy` asks whether it is the owner's enemy
export function narrowEventTarget(
    e: AbilityEvent | null,
    targetId: string
): AbilityEvent {
    return e
        ? conditionEventForTarget(e, targetId)
        : { type: 'action', actorId: targetId, abilityKey: '', targetIds: [targetId] };
}

export function whenBranch(
    effect: Extract<Effect, { kind: 'when' }>,
    i: {
        owner: BattleParticipant;
        targetId: string;
        participants: BattleParticipant[];
        event: AbilityEvent | null;
        ctx?: Pick<ConditionContext, 'rules' | 'map' | 'save'>;
    }
): NonRandomEffect[] {
    const holds = evaluateCondition(effect.if, {
        owner: i.owner,
        participants: i.participants,
        ...i.ctx,
        ...emittersFor(effect.if, i.participants, i.ctx?.map),
        event: narrowEventTarget(i.event, i.targetId),
    });

    return holds ? effect.then : (effect.else ?? []);
}
