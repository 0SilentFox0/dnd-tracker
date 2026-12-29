'use client';

import { skipToken, useQuery } from '@tanstack/react-query';

import { uiLayoutKeys } from './keys';

import type { UiLayoutView } from '@/types/battle/interface';

/** The layout only if something already loaded it: never a request */
export function useLoadedUiLayout(campaignId: string) {
    return useQuery<UiLayoutView>({
        queryKey: uiLayoutKeys.view(campaignId),
        queryFn: skipToken,
    }).data;
}
