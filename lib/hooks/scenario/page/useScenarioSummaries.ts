'use client';

import { useQuery } from '@tanstack/react-query';

import { getScenarioSummaries } from '@/lib/api/scenario';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import type { ScenarioSummaries } from '@/types/campaign/scenario';

export function useScenarioSummaries(campaignId: string) {
    return useQuery<ScenarioSummaries>({
        queryKey: scenarioKeys.summaries(campaignId),
        queryFn: () => getScenarioSummaries(campaignId),
        staleTime: 60_000,
    });
}
