import type { CastResourceChoice } from '@/lib/utils/rules/systems/types';
import type { CastLayer } from '@/types/battle/cast-layer';

/** What a cast of `level` costs in the main reserve and in health; the only place a price comes from */
export function priceOf(
    layer: CastLayer,
    choice: CastResourceChoice,
    level: number
): { pay: number; health: number } {
    if (choice.level <= 0 || level <= 0) return { pay: 0, health: 0 };

    const health = layer.healthPrices[level - 1] ?? 0;

    switch (layer.pay) {
        case 'mana':
        case 'scale':
            return { pay: layer.prices[level - 1] ?? 0, health };
        case 'health':
        case 'none':
            return { pay: 0, health };
        default:
            return { pay: 1, health };
    }
}
