import { MANA_KEY } from './keys';
import { takeFromPool, usedOf } from './pool-use';
import { priceOf } from './price';
import { reserveResource } from './reserve';

import { textRef } from '@/lib/i18n/translate/text-ref';
import type {
    RuleSystemMagicResource,
    RuleSystemSpellWeight,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

export function manaLeft(
    p: BattleParticipant
): { current: number; max: number } | null {
    const pool = p.battleData.pools?.[MANA_KEY];

    return pool
        ? {
              current: Math.max(0, pool.max - usedOf(p, MANA_KEY)),
              max: pool.max,
          }
        : null;
}

const currentMana = (p: BattleParticipant) => manaLeft(p)?.current ?? 0;

export function manaResource(
    layer: CastLayer,
    name?: string,
    weightLabel?: RuleSystemSpellWeight['label']
): RuleSystemMagicResource {
    const cheapest = Math.min(
        ...layer.prices.slice(0, Math.max(1, layer.top))
    );

    return reserveResource({
        layer,
        prefix: 'pay',
        unit: 'mana',
        quote: (caster, choice, level) => {
            const need = priceOf(layer, choice, level).pay;

            const have = currentMana(caster);

            return { need, have, payable: have >= need };
        },
        take: (caster, choice, level) =>
            takeFromPool(caster, MANA_KEY, priceOf(layer, choice, level).pay),
        label: (level, { need, have }, choice) => {
            const values = {
                name: name || textRef('abilityText.derived.defaultMana'),
                cost: need,
                left: have - need,
            };

            return layer.weight && weightLabel
                ? textRef('battleWizards.spell.pay.manaWeighed', {
                      ...values,
                      weight: textRef(weightLabel),
                      amount: choice.weight ?? 0,
                  })
                : textRef('battleWizards.spell.pay.mana', {
                      ...values,
                      level,
                  });
        },
        paid: (before, after) => {
            const spent = currentMana(before) - currentMana(after);

            if (spent <= 0) return null;

            return layer.weight
                ? 'unknown'
                : layer.prices.indexOf(spent) + 1 || 'unknown';
        },
        remaining: currentMana,
        // under a weight some spells are free and the rest are asked one by one
        hasAvailable: (caster) =>
            !!layer.weight ||
            (!!manaLeft(caster) && currentMana(caster) >= cheapest),
    });
}
