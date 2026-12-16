'use client';

import { useMutation } from '@tanstack/react-query';

import { billingApi } from '@/lib/api/billing';

export function useBillingPortal() {
    const mutation = useMutation({
        mutationFn: () => billingApi.portal(),
        onSuccess: ({ url }) => window.location.assign(url),
    });

    return {
        openPortal: () => mutation.mutate(),
        isPending: mutation.isPending || mutation.isSuccess,
        error: mutation.error?.message ?? null,
    };
}
