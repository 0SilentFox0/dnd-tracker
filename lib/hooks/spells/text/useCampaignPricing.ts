'use client';

import { useCampaignRules } from '@/lib/hooks/campaigns/rules/useCampaignRules';
import { useText } from '@/lib/i18n/react/use-text';
import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';
import {
    campaignPriceTag,
    levelPriceRow,
    paysWithoutSlots,
} from '@/lib/utils/spells/campaign-price';

/** What the campaign takes for spells, for screens with no caster; rules are one cached query */
export function useCampaignPricing(campaignId: string, spell?: PricedSpell) {
    const { data: rules } = useCampaignRules(campaignId);

    const text = useText();

    return {
        priceOfSpell: (spell: PricedSpell) => {
            const tag = rules && campaignPriceTag(rules, spell);

            return tag && text(tag);
        },
        byLevel: !!rules && paysWithoutSlots(rules, spell),
        priceRow: (levels: readonly number[], priced = spell) => {
            const row = rules && levelPriceRow(rules, levels, priced);

            return row && { label: text(row.label), costs: row.costs };
        },
    };
}
