'use client';

import { useEffect } from 'react';

import { createExternalStore, useStore } from '@/lib/hooks/common/external-store';
import type { RailGroup } from '@/lib/utils/campaigns/rail-model';

interface CampaignNav {
    campaignId: string;
    groups: RailGroup[];
    isDM: boolean;
}

const store = createExternalStore<CampaignNav | null>(null);

export const useCampaignNav = () => useStore(store, (nav) => nav, null);

export function usePublishCampaignNav({
    campaignId,
    groups,
    isDM,
}: CampaignNav) {
    useEffect(() => {
        const published = { campaignId, groups, isDM };

        store.set(published);

        // another campaign's layout may have published already
        return () =>
            store.set((current) => (current === published ? null : current));
    }, [campaignId, groups, isDM]);
}
