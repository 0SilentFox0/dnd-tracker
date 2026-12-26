import { request } from '@/lib/api/client';
import type {
    BillingRedirect,
    BillingState,
    CheckoutRequest,
} from '@/types/platform/billing';

export const billingApi = {
    me: () => request<BillingState>('/api/billing/me', { cache: 'no-store' }),
    checkout: (body: CheckoutRequest) =>
        request<BillingRedirect>('/api/billing/checkout', {
            method: 'POST',
            body: JSON.stringify(body),
        }),
    portal: () =>
        request<BillingRedirect>('/api/billing/portal', { method: 'POST' }),
};
