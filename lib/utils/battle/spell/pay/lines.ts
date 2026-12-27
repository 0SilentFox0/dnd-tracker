import { healthSpent } from './health';
import { copyKey, MANA_KEY, spellUseKey } from './keys';
import { usedOf } from './pool-use';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { scaleStateOf } from '@/lib/utils/abilities/engine/core/scales/state';
import { payingScale } from '@/lib/utils/rules/magic-layers/paying-scale';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type ScaleRules = Partial<Pick<Ruleset, 'scales' | 'magicLayers'>>;

const COPY_PREFIX = copyKey(0, '').slice(0, -'0:'.length);

/** The log lines of what a cast took from the hero's reserves, by the difference of two states */
export function paidLines(
    before: BattleParticipant,
    after: BattleParticipant,
    spell: string,
    rules: ScaleRules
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

            return key.startsWith(spellUseKey(''))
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

    return [
        ...lines,
        ...scaleLines(before, after, rules),
        ...(health > 0
            ? [textRef('battleLog.magic.paidHealth', { name, cost: health })]
            : []),
    ];
}

function scaleLines(
    before: BattleParticipant,
    after: BattleParticipant,
    rules: ScaleRules
): LogLine[] {
    const paying =
        after.spellcasting.layer?.pay === 'scale'
            ? payingScale(rules)
            : undefined;

    if (!paying) return [];

    const { id, visibleTo } = paying.scale;

    const from = scaleStateOf(before, id)?.value;

    const to = scaleStateOf(after, id)?.value;

    return from === to || from === undefined || to === undefined
        ? []
        : [
              textRef('battleLog.magic.paidScale', {
                  name: after.basicInfo.name,
                  scale: scaleLabel(paying.scale),
                  from,
                  to,
                  veil: visibleTo,
              }),
          ];
}
