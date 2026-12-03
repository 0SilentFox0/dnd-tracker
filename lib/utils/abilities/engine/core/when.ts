import {
    type ConditionContext,
    conditionEventForTarget,
    evaluateCondition,
} from '@/lib/utils/abilities/registry/conditions';
import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';
import { emittersFor } from '@/lib/utils/battle/vision/emitters';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export function narrowEventTarget(
    e: AbilityEvent | null,
    ownerId: string,
    targetId: string
): AbilityEvent {
    return e
        ? conditionEventForTarget(e, targetId)
        : { type: 'action', actorId: ownerId, abilityKey: '', targetIds: [targetId] };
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
        event: narrowEventTarget(i.event, i.owner.basicInfo.id, i.targetId),
    });

    return holds ? effect.then : (effect.else ?? []);
}
