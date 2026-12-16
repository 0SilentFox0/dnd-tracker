'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import { billingKeys } from './keys';

export type CheckoutReturn = 'success' | 'cancel' | null;

const parse = (value: string | null): CheckoutReturn =>
    value === 'success' || value === 'cancel' ? value : null;

export function useCheckoutReturn(): CheckoutReturn {
    const params = useSearchParams();

    const pathname = usePathname();

    const router = useRouter();

    const qc = useQueryClient();

    const [result] = useState(() => parse(params.get('checkout')));

    useEffect(() => {
        if (params.has('checkout')) router.replace(pathname, { scroll: false });
    }, [params, pathname, router]);

    useEffect(() => {
        if (result !== 'success') return;

        const refetch = () =>
            void qc.invalidateQueries({ queryKey: billingKeys.all() });

        refetch();

        // the webhook may land a moment after the redirect
        const timer = setTimeout(refetch, 4000);

        return () => clearTimeout(timer);
    }, [result, qc]);

    return result;
}
