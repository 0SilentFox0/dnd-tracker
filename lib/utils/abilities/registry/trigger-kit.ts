import type { FieldMeta } from './fields';

import { AttackType } from '@/lib/constants/battle';
import type { Trigger, TriggerEvent } from '@/lib/utils/abilities/schema';
import type { Segment } from '@/lib/utils/abilities/segments';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type Matcher<E extends TriggerEvent> = (
    trigger: Extract<Trigger, { event: E }>,
    event: AbilityEvent,
    owner: BattleParticipant,
    ps: BattleParticipant[]
) => boolean;

export type TriggerGroup =
    | 'always'
    | 'boundaries'
    | 'myTurn'
    | 'incoming'
    | 'outgoing'
    | 'other';

export interface TriggerDefinition<E extends TriggerEvent> {
    event: E;
    group: TriggerGroup;
    fields: readonly FieldMeta[];
    matches: Matcher<E>;
    describe?: (trigger: Extract<Trigger, { event: E }>) => Segment[];
    /** Fields of a new trigger of a module; core events keep theirs in the editor */
    defaults?: Omit<Extract<Trigger, { event: E }>, 'event'>;
}

export type SystemTriggerRows<E extends TriggerEvent> = {
    [P in E]: TriggerDefinition<P>;
};

export const ATTACK_KIND: FieldMeta = {
    name: 'attackKind',
    input: 'select',
    optional: true,
    options: [{ value: AttackType.MELEE }, { value: AttackType.RANGED }],
};

export const id = (p: BattleParticipant) => p.basicInfo.id;

export const sameSide = (a: BattleParticipant | undefined, b: BattleParticipant) =>
    !!a && a.basicInfo.side === b.basicInfo.side;
