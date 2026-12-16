'use client';

import { useQuery } from '@tanstack/react-query';

import { billingKeys } from './keys';

import { billingApi } from '@/lib/api/billing';

export function useBilling() {
    const { data, isLoading, error } = useQuery({
        queryKey: billingKeys.me,
        queryFn: billingApi.me,
        staleTime: 60_000,
    });

    return { billing: data ?? null, isLoading, error: error?.message ?? null };
}
