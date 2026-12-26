import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import type { PlanId } from '@/lib/constants/platform/plans';
import { planHighlights } from '@/lib/utils/billing/plan-display';

export function PlanPerkList({ plan }: { plan: PlanId }) {
    const t = useTranslations('billing');

    const { inherits, perks } = planHighlights(plan);

    return (
        <div className="space-y-2 text-sm">
            {inherits && (
                <p className="text-hud-muted">
                    {t('perks.everythingIn', {
                        plan: t(`plans.${inherits}.name`),
                    })}
                </p>
            )}
            <ul className="space-y-2">
                {perks.map((perk) => (
                    <li key={`${perk.kind}-${perk.key}`} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-hud-muted" />
                        <span>
                            {perk.kind === 'limit'
                                ? t(`perks.limits.${perk.key}`, {
                                      count: perk.value,
                                  })
                                : perk.kind === 'baseline'
                                  ? t(`perks.baseline.${perk.key}`)
                                  : t(`perks.features.${perk.key}`)}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
