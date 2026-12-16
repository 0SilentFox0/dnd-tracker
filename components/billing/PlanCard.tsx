import { useFormatter, useTranslations } from 'next-intl';

import { PlanPerkList } from '@/components/billing/PlanPerkList';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import {
    type BillingInterval,
    type PlanId,
    type PriceCurrency,
    TRIAL_DAYS,
} from '@/lib/constants/plans';
import { cn } from '@/lib/utils';
import { isPaidPlan, priceMajor } from '@/lib/utils/billing/plan-display';

export type PlanCta = 'trial' | 'upgrade' | 'portal' | 'current' | 'none';

export function PlanCard({
    plan,
    interval,
    currency,
    cta,
    recommended,
    pending,
    onSelect,
}: {
    plan: PlanId;
    interval: BillingInterval;
    currency: PriceCurrency;
    cta: PlanCta;
    recommended: boolean;
    pending: boolean;
    onSelect: () => void;
}) {
    const t = useTranslations('billing');

    const format = useFormatter();

    const current = cta === 'current';

    const price = isPaidPlan(plan)
        ? t(interval === 'month' ? 'price.perMonth' : 'price.perYear', {
              price: format.number(priceMajor(plan, interval, currency), {
                  style: 'currency',
                  currency: currency.toUpperCase(),
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
              }),
          })
        : t('price.free');

    return (
        <article
            aria-current={current ? 'true' : undefined}
            className={cn(
                'ds-panel flex flex-col gap-4 p-5',
                (current || recommended) &&
                    'shadow-[inset_0_0_0_1px_var(--color-hud-accent)]'
            )}
        >
            <header className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="hud-sc text-xl">{t(`plans.${plan}.name`)}</h2>
                    {recommended && !current && (
                        <HudPill tone="accent">{t('recommended')}</HudPill>
                    )}
                </div>
                <p className="text-sm text-hud-muted">
                    {t(`plans.${plan}.tagline`)}
                </p>
            </header>
            <p className="text-2xl font-semibold">{price}</p>
            <div className="flex-1">
                <PlanPerkList plan={plan} />
            </div>
            {cta === 'trial' && (
                <p className="text-center text-xs text-hud-muted">
                    {t('cta.trialNote', { days: TRIAL_DAYS })}
                </p>
            )}
            {cta !== 'none' && (
                <Button
                    className="h-auto min-h-10 whitespace-normal py-2 text-center"
                    variant={current ? 'outline' : 'default'}
                    disabled={current || pending}
                    onClick={onSelect}
                >
                    {t(`cta.${cta}`)}
                </Button>
            )}
        </article>
    );
}
