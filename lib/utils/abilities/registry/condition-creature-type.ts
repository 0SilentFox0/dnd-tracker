import type { Condition } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

export function describeCreatureType(
    c: Extract<Condition, { type: 'targetCreatureType' }>
): Segment[] {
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
