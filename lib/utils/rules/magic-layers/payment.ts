import { byRank } from './ranks';
import type { MagicLayersRules, MagicPayment } from './schema';

import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

export const PAY_CARDS: readonly MagicPayment[] = [
    'system',
    'mana',
    'copies',
    'charges',
    'health',
    'scale',
    'none',
];

/** A base that prices spells by their weight has no slots, copies or charges to offer */
export const payCardsOf = (weighed: boolean): readonly MagicPayment[] =>
    weighed ? ['system', 'mana'] : PAY_CARDS;

/** The layers as the campaign plays them: a payment left over from another base counts as the system's own */
export function layersInForce(
    rules: Pick<Ruleset, 'system' | 'magicLayers'>
): MagicLayersRules {
    const layers = rules.magicLayers;

    const weighed = !!ruleSystemOf(rules).magic.spellWeight;

    return byRank(
        rules,
        payCardsOf(weighed).includes(layers.payment)
            ? layers
            : { ...layers, payment: 'system' }
    );
}
