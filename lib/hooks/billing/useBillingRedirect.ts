'use client';

import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';

import { assertStripeUrl } from '@/lib/utils/billing/redirect';

type Redirect = { url: string };

/** Mutation that sends the browser to a validated Stripe URL; stays pending until navigation and resets after a bfcache Back. */
export function useBillingRedirect<V>(
    mutationFn: (variables: V) => Promise<Redirect>
) {
    const mutation = useMutation<Redirect, Error, V>({
        mutationFn: async (variables) => {
            const result = await mutationFn(variables);

            assertStripeUrl(result.url);

            return result;
        },
        onSuccess: ({ url }) => window.location.assign(url),
    });

    const { reset } = mutation;

    useEffect(() => {
        const onShow = (event: PageTransitionEvent) => {
            if (event.persisted) reset();
        };

        window.addEventListener('pageshow', onShow);

        return () => window.removeEventListener('pageshow', onShow);
    }, [reset]);

    return {
        run: mutation.mutate,
        isPending: mutation.isPending || mutation.isSuccess,
        error: mutation.error?.message ?? null,
    };
}
