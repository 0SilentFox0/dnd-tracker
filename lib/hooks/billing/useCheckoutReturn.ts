'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import { billingKeys } from './keys';

export type CheckoutReturn = 'success' | 'cancel' | null;

export function useCheckoutReturn(): CheckoutReturn {
    const value = useSearchParams().get('checkout');

    const qc = useQueryClient();

    const result: CheckoutReturn =
        value === 'success' || value === 'cancel' ? value : null;

    useEffect(() => {
        if (result !== 'success') return;

        const refetch = () =>
            void qc.invalidateQueries({ queryKey: billingKeys.all });

        refetch();

        // the webhook may land a moment after the redirect
        const timer = setTimeout(refetch, 4000);

        return () => clearTimeout(timer);
    }, [result, qc]);

    return result;
}
