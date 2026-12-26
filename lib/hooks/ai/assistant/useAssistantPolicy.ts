'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { setAssistantPolicy } from '@/lib/api/assistant';
import { aiKeys } from '@/lib/hooks/ai/keys';
export function useAssistantPolicy(campaignId: string) {
    const client = useQueryClient();

    return useMutation({
        mutationFn: (body: Parameters<typeof setAssistantPolicy>[1]) =>
            setAssistantPolicy(campaignId, body),
        onSuccess: async () => {
            await Promise.all([
                client.invalidateQueries({
                    queryKey: aiKeys.threadsRoot(campaignId),
                }),
                client.invalidateQueries({
                    queryKey: aiKeys.apiTokens(campaignId),
                }),
            ]);
        },
    });
}
