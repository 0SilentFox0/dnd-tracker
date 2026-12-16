'use client';

import { useBillingRedirect } from './useBillingRedirect';

import { billingApi } from '@/lib/api/billing';

export function useBillingPortal() {
    const { run, ...state } = useBillingRedirect(() => billingApi.portal());

    return { openPortal: () => run(undefined), ...state };
}
