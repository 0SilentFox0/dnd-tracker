import { useLocale, useTranslations } from 'next-intl';

import { PlanCard, type PlanCta } from '@/components/billing/PlanCard';
import { HudSection } from '@/components/hud/form';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { HudPill } from '@/components/hud/page';
import {
    type BillingInterval,
    PLAN_IDS,
    PLAN_RANK,
    type PlanId,
    type PriceCurrency,
    TRIAL_PLAN,
} from '@/lib/constants/platform/plans';
import { LEGAL_PATH } from '@/lib/constants/platform/site';
import { yearlySavedMonths } from '@/lib/utils/billing/plan-display';
import type { BillingState } from '@/types/platform/billing';

function ctaFor(plan: PlanId, billing: BillingState): PlanCta {
    if (plan === billing.plan) return 'current';

    if (billing.source === 'admin') return 'none';

    if (
        billing.source === 'grant' &&
        PLAN_RANK[plan] <= PLAN_RANK[billing.plan]
    )
        return 'none';

    if (billing.status !== null) return 'portal';

    if (plan === TRIAL_PLAN && !billing.trialUsed) return 'trial';

    return 'upgrade';
}

export function PlanGrid({
    billing,
    interval,
    onIntervalChange,
    currency,
    pending,
    onSelect,
}: {
    billing: BillingState;
    interval: BillingInterval;
    onIntervalChange: (interval: BillingInterval) => void;
    currency: PriceCurrency;
    pending: boolean;
    onSelect: (plan: PlanId, cta: PlanCta) => void;
}) {
    const t = useTranslations('billing');

    const legal = LEGAL_PATH[useLocale() === 'uk' ? 'uk' : 'en'];

    return (
        <HudSection>
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <HudSegmented
                    id="billing-interval"
                    label={t('interval.label')}
                    value={interval}
                    onValueChange={onIntervalChange}
                    options={[
                        { value: 'month', label: t('interval.month') },
                        { value: 'year', label: t('interval.year') },
                    ]}
                />
                <HudPill tone="accent">
                    {t('interval.saving', {
                        months: yearlySavedMonths(TRIAL_PLAN, currency),
                    })}
                </HudPill>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4">
                {PLAN_IDS.map((plan) => {
                    const cta = ctaFor(plan, billing);

                    return (
                        <PlanCard
                            key={plan}
                            plan={plan}
                            interval={interval}
                            currency={currency}
                            cta={cta}
                            recommended={plan === TRIAL_PLAN}
                            pending={pending}
                            onSelect={() => onSelect(plan, cta)}
                        />
                    );
                })}
            </div>
            <p className="mt-3 text-xs text-hud-faint">{t('vat')}</p>
            <p className="mt-1 text-xs text-hud-faint">
                {t.rich('legalLinks', {
                    terms: (chunks) => (
                        <a
                            href={legal.terms}
                            className="underline hover:text-hud-ink"
                        >
                            {chunks}
                        </a>
                    ),
                    refunds: (chunks) => (
                        <a
                            href={legal.refunds}
                            className="underline hover:text-hud-ink"
                        >
                            {chunks}
                        </a>
                    ),
                })}
            </p>
        </HudSection>
    );
}
