import { conditionKeysAll, conditionKeySegment } from './labels';

import {
    type AnyConditionKey,
    type Condition,
} from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { isSuppressedAt } from '@/lib/utils/battle/participant/state';
import type { BattleParticipant } from '@/types/battle';

type Of<T extends Condition['type']> = Extract<Condition, { type: T }>;

export function describeCreatureType(c: Of<'targetCreatureType'>): Segment[] {
    const types = c.types.join(', ');

    return c.who
        ? [
              seg('summary.conditions.creatureTypeOf', {
                  types,
                  who: seg(`summary.conditions.who.${c.who}`),
              }),
          ]
        : [seg('summary.conditions.targetCreatureType', { types })];
}

export function describeHasCondition(c: Of<'targetHasCondition'>): Segment[] {
    const known = (conditionKeysAll() as readonly string[]).includes(
        c.condition
    );

    return [
        seg(
            c.bySelf
                ? 'summary.conditions.targetHasConditionBySelf'
                : 'summary.conditions.targetHasCondition',
            {
                condition: known
                    ? conditionKeySegment(c.condition as AnyConditionKey)
                    : c.condition,
            }
        ),
    ];
}

// bySelf: the state was put on the target by the condition's owner (`source`)
export function hasConditionFrom(
    p: BattleParticipant,
    c: Of<'targetHasCondition'>,
    ownerId: string
): boolean {
    return p.battleData.activeEffects.some(
        (e) =>
            !isSuppressedAt(e) &&
            e.effects.some((m) => m.type === c.condition) &&
            (!c.bySelf || e.source?.participantId === ownerId)
    );
}
