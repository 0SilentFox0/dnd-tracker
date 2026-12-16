'use client';

import { useBillingRedirect } from './useBillingRedirect';

import { billingApi } from '@/lib/api/billing';
import type { CheckoutRequest } from '@/types/billing';

export function useCheckout() {
    const { run, ...state } = useBillingRedirect((body: CheckoutRequest) =>
        billingApi.checkout(body)
    );

    return { checkout: run, ...state };
}
