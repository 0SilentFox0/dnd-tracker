import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import type { PlanId } from '@/lib/constants/plans';
import { planPerks } from '@/lib/utils/billing/plan-display';

export function PlanPerkList({ plan }: { plan: PlanId }) {
    const t = useTranslations('billing.perks');

    return (
        <ul className="space-y-2 text-sm">
            {planPerks(plan).map((perk) => (
                <li key={perk.key} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-hud-accent-fg" />
                    <span>
                        {perk.kind === 'limit'
                            ? t(`limits.${perk.key}`, { count: perk.value })
                            : t(`features.${perk.key}`)}
                    </span>
                </li>
            ))}
        </ul>
    );
}
