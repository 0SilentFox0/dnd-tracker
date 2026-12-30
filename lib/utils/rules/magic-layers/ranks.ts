import { DEFAULT_PRICES } from './defaults';
import type { MagicLayersRules } from './schema';

import { clamp } from '@/lib/utils/common/clamp';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { limitOf } from '@/lib/utils/rules/systems/limits';

const DEFAULT_TENTH = 15;

const NINTH = 8;

/** The tenth price keeps the ratio the campaign's ninth has to the default one */
function withTenthPrice(prices: number[], max: number): number[] {
    if (prices.length > NINTH + 1) return prices;

    const scaled = Math.round(
        (DEFAULT_TENTH * prices[NINTH]) / DEFAULT_PRICES[NINTH]
    );

    return [...prices, clamp(scaled, prices[NINTH], max)];
}

/** The level tables as long as the highest rank of the system; shorter systems keep them as they are */
export function byRank(
    rules: Partial<Pick<Ruleset, 'system'>>,
    layers: MagicLayersRules
): MagicLayersRules {
    const top = limitOf(rules, 'spellRank').max;

    const { prices, healthPrices, charges } = layers;

    if ([prices, healthPrices, charges.uses].every((t) => t.length >= top))
        return layers;

    if (top <= NINTH + 1) return layers;

    return {
        ...layers,
        prices: withTenthPrice(prices, 999),
        healthPrices: withTenthPrice(healthPrices, 99),
        charges: {
            ...charges,
            uses:
                charges.uses.length > NINTH + 1
                    ? charges.uses
                    : [...charges.uses, charges.uses[NINTH]],
        },
    };
}
