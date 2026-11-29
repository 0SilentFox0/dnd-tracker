import type {
    AbilityRunContext,
    Downed,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import type {
    AnyEffect,
    Effect,
    StaticEffect,
} from '@/lib/utils/abilities/schema';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface EffectApplyInput<E extends AnyEffect = Effect> {
    participants: BattleParticipant[];
    ability: ResolvedAbility;
    effectIndex: number;
    ownerId: string;
    effect: E;
    targetIds: string[];
    event: AbilityEvent;
    ctx: AbilityRunContext;
}

export interface EffectApplyResult {
    participants: BattleParticipant[];
    messages: LogLine[];
    actionModifiers?: { participantId: string; effect: StaticEffect }[];
    downed?: Downed[];
    summons?: SummonRequest[];
    /** Follow-up events; the depth-0 run fires them after the effect (never from nested runs). */
    events?: AbilityEvent[];
}
