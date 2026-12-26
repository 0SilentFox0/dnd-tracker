'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { generateScenarioSummary } from '@/lib/api/scenario';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import { errorMessage } from '@/lib/utils/common/error-message';

export function useGenerateScenarioSummary(campaignId: string) {
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: ({ pageId, force }: { pageId: string; force?: boolean }) =>
            generateScenarioSummary(campaignId, pageId, force),
        onSuccess: () =>
            Promise.all([
                queryClient.invalidateQueries({
                    queryKey: scenarioKeys.summaries(campaignId),
                }),
                queryClient.invalidateQueries({
                    queryKey: scenarioKeys.index(campaignId),
                }),
            ]),
    });

    return {
        generate: (pageId: string, force?: boolean) =>
            mutation.mutate({ pageId, force }),
        pendingPageId: mutation.isPending ? mutation.variables.pageId : null,
        errorFor: (pageId: string) =>
            mutation.isError && mutation.variables.pageId === pageId
                ? errorMessage(mutation.error, '')
                : null,
    };
}
