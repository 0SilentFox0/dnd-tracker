'use client';

import { useQuery } from '@tanstack/react-query';

import { LOCATION_SUBJECTS } from './subjects';

import { LOCATION_PAGE_STALE_MS } from '@/lib/constants/campaign/world';
import type { LocationSubjectRef } from '@/types/campaign/world-location';

export function useLocationPage(
    campaignId: string,
    { kind, id }: LocationSubjectRef
) {
    const subject = LOCATION_SUBJECTS[kind];

    return useQuery({
        queryKey: subject.key(campaignId, id),
        queryFn: () => subject.read(campaignId, id),
        staleTime: LOCATION_PAGE_STALE_MS,
    });
}
