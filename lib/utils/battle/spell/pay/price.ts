import type { CastResourceChoice } from '@/lib/utils/rules/systems/types';
import type { CastLayer } from '@/types/battle/cast-layer';

/** A cast that takes nothing: by the weight where the layer has one, by the level otherwise */
export const isFree = (
    layer: Pick<CastLayer, 'weight'>,
    choice: CastResourceChoice
): boolean => (layer.weight ? choice.weight === 0 : choice.level <= 0);

// the rounding keeps 10 * 0.7 from costing 8
const weighed = (weight: number, rate: number): number =>
    Math.ceil(Number((weight * rate).toFixed(6)));

/** What a cast of `level` costs in the main reserve and in health; the only place a price comes from */
export function priceOf(
    layer: Pick<CastLayer, 'pay' | 'weight' | 'prices' | 'healthPrices'>,
    choice: CastResourceChoice,
    level: number
): { pay: number; health: number } {
    const { weight } = layer;

    if (isFree(layer, choice) || (!weight && level <= 0))
        return { pay: 0, health: 0 };

    const amount = weight
        ? weighed(choice.weight ?? 0, weight.perUnit)
        : (layer.prices[level - 1] ?? 0);

    const health = weight
        ? weighed(choice.weight ?? 0, weight.healthPerUnit)
        : (layer.healthPrices[level - 1] ?? 0);

    switch (layer.pay) {
        case 'mana':
        case 'scale':
            return { pay: amount, health };
        case 'health':
        case 'none':
            return { pay: 0, health };
        default:
            return { pay: 1, health };
    }
}
