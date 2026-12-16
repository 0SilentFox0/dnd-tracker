'use client';

import { useState } from 'react';
import { useTimeZone, useTranslations } from 'next-intl';

import { CurrentPlanPanel } from '@/components/billing/CurrentPlanPanel';
import { PlanCard, type PlanCta } from '@/components/billing/PlanCard';
import { PlanCompareTable } from '@/components/billing/PlanCompareTable';
import { ErrorState, FormAlert, LoadingState } from '@/components/common/states';
import { HudFormPage, HudSection } from '@/components/hud/form';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { HudPill } from '@/components/hud/page';
import {
    type BillingInterval,
    PLAN_IDS,
    PLAN_RANK,
    type PlanId,
    TRIAL_PLAN,
} from '@/lib/constants/plans';
import {
    useBilling,
    useBillingPortal,
    useCheckout,
    useCheckoutReturn,
} from '@/lib/hooks/billing';
import { isPaidPlan } from '@/lib/utils/billing/plan';
import {
    currencyForTimeZone,
    yearlySavedMonths,
} from '@/lib/utils/billing/plan-display';
import type { BillingState } from '@/types/billing';

const RECOMMENDED: PlanId = TRIAL_PLAN;

function ctaFor(plan: PlanId, billing: BillingState): PlanCta {
    if (plan === billing.plan) return 'current';

    if (billing.source === 'admin') return 'none';

    if (billing.source === 'grant' && PLAN_RANK[plan] <= PLAN_RANK[billing.plan])
        return 'none';

    if (billing.status !== null) return 'portal';

    if (plan === TRIAL_PLAN && !billing.trialUsed) return 'trial';

    return 'upgrade';
}

export function SubscriptionClient() {
    const t = useTranslations('billing');

    const { billing, isLoading, error } = useBilling();

    const checkout = useCheckout();

    const portal = useBillingPortal();

    const returned = useCheckoutReturn();

    const [interval, setInterval] = useState<BillingInterval>('year');

    const zoneCurrency = currencyForTimeZone(useTimeZone());

    const currency = billing?.currency ?? zoneCurrency;

    const pending = checkout.isPending || portal.isPending;

    const select = (plan: PlanId, cta: PlanCta) => {
        if (cta === 'portal') portal.openPortal();
        else if (isPaidPlan(plan)) checkout.checkout({ plan, interval, currency });
    };

    return (
        <HudFormPage
            className="subscription-page max-w-none"
            header={{ title: t('title'), aside: t('subtitle') }}
        >
            {isLoading && <LoadingState />}
            {!isLoading && !billing && (
                <ErrorState error={new Error(error ?? t('title'))} />
            )}
            {billing && (
                <div className="space-y-6">
                    {returned && (
                        <p
                            role="status"
                            className="ds-inset px-4 py-3 text-sm text-hud-soft"
                        >
                            {t(`checkout.${returned}`)}
                        </p>
                    )}
                    {(checkout.error || portal.error) && (
                        <FormAlert>{checkout.error ?? portal.error}</FormAlert>
                    )}
                    <CurrentPlanPanel
                        billing={billing}
                        portal={{
                            open: portal.openPortal,
                            pending,
                        }}
                    />
                    {billing.mode === 'off' ? (
                        <p
                            role="status"
                            className="ds-inset px-4 py-3 text-sm text-hud-soft"
                        >
                            {t('comingSoon')}
                        </p>
                    ) : (
                        <>
                    <HudSection>
                        <div className="mb-4 flex flex-wrap items-center gap-3">
                            <HudSegmented
                                id="billing-interval"
                                label={t('interval.label')}
                                value={interval}
                                onValueChange={setInterval}
                                options={[
                                    {
                                        value: 'month',
                                        label: t('interval.month'),
                                    },
                                    {
                                        value: 'year',
                                        label: t('interval.year'),
                                    },
                                ]}
                            />
                            <HudPill tone="accent">
                                {t('interval.saving', {
                                    months: yearlySavedMonths(
                                        TRIAL_PLAN,
                                        currency
                                    ),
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
                                        recommended={plan === RECOMMENDED}
                                        pending={pending}
                                        onSelect={() => select(plan, cta)}
                                    />
                                );
                            })}
                        </div>
                        <p className="mt-3 text-xs text-hud-faint">{t('vat')}</p>
                    </HudSection>
                    <PlanCompareTable current={billing.plan} />
                        </>
                    )}
                </div>
            )}
        </HudFormPage>
    );
}
