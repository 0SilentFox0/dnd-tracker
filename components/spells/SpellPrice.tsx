'use client';

import { useParams } from 'next/navigation';

import { useCampaignPricing } from '@/lib/hooks/spells';
import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';

/** The price of a spell by the campaign rules; renders nothing in a campaign that pays as the system does */
export default function SpellPrice({ spell }: { spell: PricedSpell }) {
    const campaignId = useParams<{ id?: string }>()?.id ?? '';

    const price = useCampaignPricing(campaignId).priceOfSpell(spell);

    return price ? (
        <p data-spell-price className="text-sm text-hud-accent-fg">
            {price}
        </p>
    ) : null;
}
