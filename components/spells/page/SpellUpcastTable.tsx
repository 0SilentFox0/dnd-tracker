'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useCampaignPricing } from '@/lib/hooks/spells';
import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';
import type { SpellFlowModel } from '@/lib/utils/spells/flow-model';

export function SpellUpcastTable({
    upcast,
    spell,
}: {
    upcast: NonNullable<SpellFlowModel['upcast']>;
    spell?: PricedSpell;
}) {
    const t = useTranslations('spells.view.upcast');

    const campaignId = useParams<{ id?: string }>()?.id ?? '';

    const pricing = useCampaignPricing(campaignId, spell);

    const price = pricing.priceRow(upcast.levels);

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <tbody>
                    <tr>
                        <th scope="row" className="py-1 pr-3 text-left font-normal text-hud-muted">
                            {t(pricing.byLevel ? 'level' : 'slot')}
                        </th>
                        {upcast.levels.map((level) => (
                            <td key={level} className="px-2 py-1 text-hud-ink">
                                {level}
                            </td>
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className="py-1 pr-3 text-left font-normal text-hud-muted">
                            {t('dice')}
                        </th>
                        {upcast.dice.map((dice, i) => (
                            <td key={i} className="px-2 py-1 whitespace-nowrap text-hud-accent-fg">
                                {dice}
                            </td>
                        ))}
                    </tr>
                    {price && (
                        <tr>
                            <th
                                scope="row"
                                className="py-1 pr-3 text-left font-normal text-hud-muted"
                            >
                                {price.label}
                            </th>
                            {price.costs.map((cost, i) => (
                                <td
                                    key={upcast.levels[i]}
                                    className="px-2 py-1 text-hud-ink"
                                >
                                    {cost}
                                </td>
                            ))}
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
