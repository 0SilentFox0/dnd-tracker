'use client';

import { useQuery } from '@tanstack/react-query';

import { uiLayoutKeys } from './keys';

import { getUiLayout } from '@/lib/api/battle-interface';
import type { UiLayoutView } from '@/types/battle/interface';

const EMPTY: UiLayoutView = { version: 0, layout: null };

export function useUiLayout(campaignId: string): UiLayoutView {
    const { data } = useQuery({
        queryKey: uiLayoutKeys.view(campaignId),
        queryFn: () => getUiLayout(campaignId),
        // the event and the resync keep it current
        staleTime: Infinity,
    });

    return data ?? EMPTY;
}
