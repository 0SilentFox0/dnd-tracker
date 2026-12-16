'use client';

import { useMutation } from '@tanstack/react-query';

import { billingApi } from '@/lib/api/billing';
import type { CheckoutRequest } from '@/types/billing';

export function useCheckout() {
    const mutation = useMutation({
        mutationFn: (body: CheckoutRequest) => billingApi.checkout(body),
        onSuccess: ({ url }) => window.location.assign(url),
    });

    return {
        checkout: (body: CheckoutRequest) => mutation.mutate(body),
        isPending: mutation.isPending || mutation.isSuccess,
        error: mutation.error?.message ?? null,
    };
}
