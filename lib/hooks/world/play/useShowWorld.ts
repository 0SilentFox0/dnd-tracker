'use client';

import { useMemo } from 'react';

import { useWorldView } from './useWorldView';

import { useWorldMap } from '@/lib/hooks/world/useWorldMap';
import {
    mergePartyViews,
    sanitizeDmDetail,
} from '@/lib/utils/world/visibility/party-view';
import {
    viewToMapProps,
    type WorldViewMapProps,
} from '@/lib/utils/world/visibility/view-props';
import type { MapPoint } from '@/types/campaign/world';
import type { ShowWorld } from '@/types/media/show';

export function useShowWorld(
    campaignId: string,
    world: ShowWorld,
    isDM: boolean,
    readOnly = false
) {
    const player = useWorldView(campaignId, {
        mapId: isDM ? null : world.mapId,
        keepPrevious: true,
    });

    const dm = useWorldMap(campaignId, isDM ? world.mapId : null, {
        keepPrevious: true,
    });

    const party = useWorldView(campaignId, {
        mapId: readOnly ? world.mapId : null,
        asParty: true,
        keepPrevious: true,
    });

    const query = isDM ? dm : player;

    const props = useMemo<WorldViewMapProps | undefined>(() => {
        if (readOnly) {
            if (!dm.data || party.isPending) return undefined;

            return party.data
                ? mergePartyViews([party.data])
                : sanitizeDmDetail(dm.data);
        }

        if (isDM)
            return dm.data
                ? { detail: dm.data, heroes: dm.data.heroes ?? [] }
                : undefined;

        return player.data ? viewToMapProps(player.data) : undefined;
    }, [isDM, readOnly, dm.data, player.data, party.data, party.isPending]);

    const target = world.focusMarkerId
        ? props?.detail.markers.find((m) => m.id === world.focusMarkerId)
        : undefined;

    const { x, y } = target ?? { x: 0, y: 0 };

    const targetId = target?.id;

    // keyed by value so a refetch does not re-centre a map the viewer panned
    const focus = useMemo<{ point: MapPoint; seq: number } | undefined>(
        () => (targetId ? { point: { x, y }, seq: 1 } : undefined),
        [targetId, x, y]
    );

    const status: 'loading' | 'missing' | 'ready' = props
        ? 'ready'
        : query.isError
          ? 'missing'
          : 'loading';

    return { status, props, focus, selectedId: target?.id, mapId: world.mapId };
}
