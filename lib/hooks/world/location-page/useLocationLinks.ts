'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { useBattleBriefs } from '@/lib/hooks/battles';
import { useNotify } from '@/lib/hooks/common';
import { useTracks } from '@/lib/hooks/music';
import { useBattleLaunch, useShowControl } from '@/lib/hooks/show';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { BattleBrief } from '@/types/battle-actions';

export interface LocationLinkRow<T> {
    id: string;
    item: T | null;
}

const byId = <T extends { id: string }>(
    ids: string[],
    items: T[] | undefined
) => {
    const map = new Map(items?.map((i) => [i.id, i]));

    return ids.map(
        (id): LocationLinkRow<T> => ({
            id,
            item: map.get(id) ?? null,
        })
    );
};

export function useLocationLinks({
    campaignId,
    battleIds,
    trackIds,
    enabled,
}: {
    campaignId: string;
    battleIds: string[];
    trackIds: string[];
    enabled: boolean;
}) {
    const t = useTranslations('worldLocation.links');

    const notify = useNotify();

    const briefs = useBattleBriefs(campaignId, {
        enabled: enabled && battleIds.length > 0,
    });

    const tracks = useTracks(campaignId, {
        enabled: enabled && trackIds.length > 0,
    });

    const control = useShowControl(campaignId, notify);

    const lookup = useMemo(
        () => ({
            battles: briefs.data
                ? new Map<string, BattleBrief>(
                      briefs.data.map((b) => [b.id, b])
                  )
                : null,
            show: null,
        }),
        [briefs.data]
    );

    const battleLaunch = useBattleLaunch({
        campaignId,
        control,
        lookup,
        onError: (error) => void notify(errorMessage(error, t('battleFailed'))),
    });

    return {
        battles: byId(battleIds, briefs.data),
        tracks: byId(trackIds, tracks.data),
        loading: briefs.isLoading || tracks.isLoading,
        error: briefs.error ?? tracks.error,
        retry: () => {
            if (briefs.isError) void briefs.refetch();

            if (tracks.isError) void tracks.refetch();
        },
        actions: {
            launchBattle: battleLaunch.launch,
            playTrack: (trackId: string) =>
                void control.send({
                    action: 'audio',
                    command: { action: 'play', trackId },
                }),
        },
        pending: control.pending || battleLaunch.pending,
    };
}
