import type { FieldMeta } from '../fields';

import type {
    AbilityRunContext,
    Downed,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import type {
    AnyEffect,
    Effect,
    EffectKind,
    StaticEffect,
} from '@/lib/utils/abilities/schema';
import type { Segment } from '@/lib/utils/abilities/segments';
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
    /** Percent a suppressed caster's spell loses: heals and periodic ticks shrink once, when applied */
    weaken?: number;
}

export interface EffectApplyResult {
    participants: BattleParticipant[];
    messages: LogLine[];
    actionModifiers?: { participantId: string; effect: StaticEffect }[];
    downed?: Downed[];
    summons?: SummonRequest[];
    /** Follow-up events; the depth-0 run fires them after the effect (never from nested runs). */
    events?: AbilityEvent[];
    /** Follow-ups of a check branch: the run they start opens no checks */
    checkEvents?: AbilityEvent[];
}

export interface EffectDefinition<K extends EffectKind> {
    kind: K;
    static: boolean;
    pickable?: false;
    fields: readonly FieldMeta[];
    describe: (e: Extract<AnyEffect, { kind: K }>) => Segment[];
    apply: (
        input: EffectApplyInput<Extract<AnyEffect, { kind: K }>>
    ) => EffectApplyResult;
}

export type EffectRows<K extends EffectKind> = {
    [P in K]: EffectDefinition<P>;
};
