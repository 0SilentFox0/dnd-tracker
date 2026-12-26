import { typedConditionLabel } from './labels';

import type { Condition } from '@/lib/utils/abilities/schema';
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
    return [
        seg(
            c.bySelf
                ? 'summary.conditions.targetHasConditionBySelf'
                : 'summary.conditions.targetHasCondition',
            { condition: typedConditionLabel(c.condition) }
        ),
    ];
}

export function describeArmorWorn(c: Of<'armorWorn'>): Segment[] {
            return [
                seg('summary.conditions.armorWorn', {
                    categories: {
                        join: ', ',
                        items: c.categories.map((k) =>
                            seg(`summary.conditions.armorKinds.${k}`)
                        ),
                    },
                    shield: c.shield ?? 'any',
                }),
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
