import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    castChoice,
    type PricedSpell,
} from '@/lib/utils/battle/spell/pay/choice';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import {
    type PricedLayer,
    type PriceTag,
    priceTagOf,
} from '@/lib/utils/battle/spell/pay/price-tag';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { TextRef } from '@/types/text';

type PriceRules = Pick<Ruleset, 'system' | 'magicLayers' | 'scales'>;

/** The campaign's own payment as a layer with no caster; nothing where a spell has no price to show */
function campaignLayer(rules: PriceRules): PricedLayer | undefined {
    if (!rules.magicLayers) return undefined;

    const { payment, prices, healthPrices, weight } = layersInForce(rules);

    if (payment === 'system' || payment === 'none' || payment === 'copies')
        return undefined;

    return {
        pay: payment,
        prices,
        healthPrices,
        ...(ruleSystemOf(rules).magic.spellWeight && { weight }),
    };
}

const reserveName = (tag: Extract<PriceTag, { kind: 'mana' | 'scale' }>) =>
    tag.name ?? textRef('spells.price.mana');

/** The price of a spell by the campaign rules alone */
export function campaignPriceTag(
    rules: PriceRules,
    spell: PricedSpell
): TextRef | undefined {
    const layer = ownPayOf(rules, spell) ? undefined : campaignLayer(rules);

    const tag = layer && priceTagOf(rules, layer, castChoice(rules, spell));

    switch (tag?.kind) {
        case 'mana':
        case 'scale':
            return textRef('spells.price.named', {
                name: reserveName(tag),
                cost: tag.cost,
            });
        case 'health':
            return textRef('spells.price.health', { cost: tag.cost });
        case 'counted':
            return textRef('spells.price.charges', {
                uses: layersInForce(rules).charges.uses[spell.level - 1] ?? 0,
            });
        default:
            return undefined;
    }
}

/** A row of prices by spell level, where the price follows the level */
export function levelPriceRow(
    rules: PriceRules,
    levels: readonly number[],
    spell?: PricedSpell
): { label: TextRef | string; costs: (number | string)[] } | undefined {
    const layer = ownPayOf(rules, spell ?? null)
        ? undefined
        : campaignLayer(rules);

    if (!layer || layer.weight || layer.pay === 'charges') return undefined;

    const tags = levels.map((level) =>
        priceTagOf(rules, layer, { level, spellId: '' })
    );

    const [first] = tags;

    if (!first || first.kind === 'counted') return undefined;

    const name = first.kind === 'health' ? 'HP' : reserveName(first);

    return {
        label: name,
        costs: tags.map((tag) =>
            tag && tag.kind !== 'counted' ? tag.cost : 0
        ),
    };
}

/** The campaign counts spells by something other than the slots of the base */
export const paysWithoutSlots = (
    rules: PriceRules,
    spell?: PricedSpell
): boolean =>
    !ownPayOf(rules, spell ?? null) &&
    !!rules.magicLayers &&
    layersInForce(rules).payment !== 'system';
