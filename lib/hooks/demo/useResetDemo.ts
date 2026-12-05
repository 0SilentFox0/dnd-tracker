'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { resetDemo } from '@/lib/api/demo';

export function useResetDemo(campaignId: string) {
    const queryClient = useQueryClient();

    const router = useRouter();

    return useMutation({
        mutationFn: () => resetDemo(campaignId),
        onSuccess: async () => {
            // drop every cached entity (name, onboarding, ...) and refetch active ones before the server tree refreshes
            await queryClient.resetQueries();
            router.refresh();
        },
    });
}
