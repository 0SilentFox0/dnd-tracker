import { isFree, priceOf } from './price';

import { payingScale } from '@/lib/utils/rules/magic-layers/paying-scale';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastResourceChoice } from '@/lib/utils/rules/systems/types';
import type { CastLayer } from '@/types/battle/cast-layer';
import type { LogLine } from '@/types/text';

export type PricedLayer = Pick<
    CastLayer,
    'pay' | 'prices' | 'healthPrices' | 'weight' | 'veiled'
>;

/** `counted`: paid by copies or charges, so there is no amount to name */
export type PriceTag =
    | { kind: 'mana' | 'scale'; name?: LogLine; cost: number | string }
    | { kind: 'health'; cost: number }
    | { kind: 'counted' };

/** What a cast takes, before any wording; nothing for a free spell */
export function priceTagOf(
    rules: Partial<Pick<Ruleset, 'scales' | 'magicLayers'>>,
    layer: PricedLayer,
    choice: CastResourceChoice
): PriceTag | undefined {
    if (isFree(layer, choice)) return undefined;

    if (layer.weight && choice.weight === undefined) return undefined;

    const price = priceOf(layer, choice, choice.level);

    switch (layer.pay) {
        case 'mana':
            return {
                kind: 'mana',
                name: rules.magicLayers?.mana.name || undefined,
                cost: price.pay,
            };
        case 'scale': {
            const paying = layer.veiled ? undefined : payingScale(rules);

            return (
                paying && {
                    kind: 'scale',
                    name: scaleLabel(paying.scale),
                    cost: `${paying.change === 'gain' ? '+' : '−'}${price.pay}`,
                }
            );
        }
        case 'health':
            return { kind: 'health', cost: price.health };
        default:
            return { kind: 'counted' };
    }
}
