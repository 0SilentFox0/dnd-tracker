import { healthSpent } from './health';
import { copyKey, MANA_KEY, useKey } from './keys';
import { usedOf } from './pool-use';

import { textRef } from '@/lib/i18n/translate/text-ref';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const COPY_PREFIX = copyKey(0, '').slice(0, -'0:'.length);

/** The log lines of what a cast took from the hero's reserves, by the difference of two states */
export function paidLines(
    before: BattleParticipant,
    after: BattleParticipant,
    spell: string
): LogLine[] {
    const name = after.basicInfo.name;

    const lines = Object.entries(after.battleData.pools ?? {}).flatMap(
        ([key, pool]) => {
            const spent = usedOf(after, key) - usedOf(before, key);

            const left = Math.max(0, pool.max - usedOf(after, key));

            if (spent <= 0) return [];

            if (key === MANA_KEY)
                return [
                    textRef('battleLog.magic.paidMana', {
                        name,
                        cost: spent,
                        pool: pool.label || textRef('errors.castUnit.mana'),
                        current: left,
                        max: pool.max,
                    }),
                ];

            if (key.startsWith(COPY_PREFIX))
                return [
                    textRef('battleLog.magic.paidCopy', {
                        name,
                        spell,
                        level: Number(
                            key.slice(COPY_PREFIX.length).split(':')[0]
                        ),
                        left,
                    }),
                ];

            return key.startsWith(useKey(''))
                ? [
                      textRef('battleLog.magic.paidCharge', {
                          name,
                          spell,
                          left,
                          uses: pool.max,
                      }),
                  ]
                : [];
        }
    );

    const health = healthSpent(before, after);

    return health > 0
        ? [
              ...lines,
              textRef('battleLog.magic.paidHealth', { name, cost: health }),
          ]
        : lines;
}
