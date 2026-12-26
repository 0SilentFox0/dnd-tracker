'use client';

import { useState } from 'react';

import { useWorldPlay } from './useWorldPlay';

import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import { usePusherShowSync } from '@/lib/hooks/show';
import { useTrailView } from '@/lib/hooks/world/travel/useTrailView';
import { useWorldTrail } from '@/lib/hooks/world/travel/useWorldTrail';

export function useWorldPlayView(
    campaignId: string,
    mapId: string | null,
    markerId?: string
) {
    const play = useWorldPlay(campaignId, mapId, markerId);

    const [journalOpen, setJournalOpen] = useState(false);

    const map = play.view.data?.map;

    const trail = useTrailView(
        useWorldTrail(campaignId, mapId).data,
        map ? map.width / map.height : 1
    );

    usePusherShowSync(campaignId, !!mapId);

    const isDesktop = useMediaQuery(DESKTOP_QUERY);

    return {
        play,
        trail,
        isDesktop,
        journal: { open: journalOpen, set: setJournalOpen },
    };
}

export type WorldPlayView = ReturnType<typeof useWorldPlayView>;
