'use client';

import { useState } from 'react';
import { useTimeZone, useTranslations } from 'next-intl';

import { CheckoutBanner } from '@/components/billing/CheckoutBanner';
import { CurrentPlanPanel } from '@/components/billing/CurrentPlanPanel';
import type { PlanCta } from '@/components/billing/PlanCard';
import { PlanCompareTable } from '@/components/billing/PlanCompareTable';
import { PlanGrid } from '@/components/billing/PlanGrid';
import { ErrorState, FormAlert, LoadingState } from '@/components/common/states';
import { HudFormPage } from '@/components/hud/form';
import type { BillingInterval, PlanId } from '@/lib/constants/platform/plans';
import {
    useBilling,
    useBillingPortal,
    useCheckout,
    useCheckoutReturn,
} from '@/lib/hooks/billing';
import { isPaidPlan } from '@/lib/utils/billing/plan';
import { currencyForTimeZone } from '@/lib/utils/billing/plan-display';

export function SubscriptionClient() {
    const t = useTranslations('billing');

    const { billing, isLoading, error } = useBilling();

    const checkout = useCheckout();

    const portal = useBillingPortal();

    const returned = useCheckoutReturn();

    const [interval, setBillingInterval] = useState<BillingInterval>('year');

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
                <ErrorState error={error ?? new Error(t('loadFailed'))} />
            )}
            {billing && (
                <div className="space-y-6">
                    <CheckoutBanner returned={returned} />
                    {(checkout.error || portal.error) && (
                        <FormAlert>{checkout.error ?? portal.error}</FormAlert>
                    )}
                    <CurrentPlanPanel
                        billing={billing}
                        portal={{ open: portal.openPortal, pending }}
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
                            <PlanGrid
                                billing={billing}
                                interval={interval}
                                onIntervalChange={setBillingInterval}
                                currency={currency}
                                pending={pending}
                                onSelect={select}
                            />
                            <PlanCompareTable current={billing.plan} />
                        </>
                    )}
                </div>
            )}
        </HudFormPage>
    );
}
