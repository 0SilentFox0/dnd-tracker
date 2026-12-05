'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { resetDemo } from '@/lib/api/demo';

export function useResetDemo(campaignId: string) {
    const queryClient = useQueryClient();

    const router = useRouter();

    return useMutation({
        mutationFn: () => resetDemo(campaignId),
        onSuccess: () => {
            queryClient.clear();
            router.refresh();
        },
    });
}
