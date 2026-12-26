'use client';

import { useState } from 'react';

import type { ShowControl } from '@/lib/hooks/show';
import { type TravelMoved, useWorldMap, useWorldMaps } from '@/lib/hooks/world';
import type { ShowState } from '@/types/media/show';

/** The DM's own map and marker; a choice lasts until the stage moves to another map. */
export function useWorldPicks(
    campaignId: string,
    world: ShowState['world'],
    control: ShowControl
) {
    const { data: maps } = useWorldMaps(campaignId, { refetchOnMount: false });

    const shownMapId = world?.mapId;

    const [mapPick, setMapPick] = useState<{
        base: string | undefined;
        id: string;
    } | null>(null);

    const [focusPick, setFocusPick] = useState<{
        base: string | undefined;
        mapId: string;
        id: string;
    } | null>(null);

    const root = maps?.find((m) => !m.parentMapId);

    const mapId =
        (mapPick?.base === shownMapId ? mapPick?.id : undefined) ??
        shownMapId ??
        root?.id ??
        null;

    const { data: detail } = useWorldMap(campaignId, mapId, {
        refetchOnMount: false,
    });

    const showing = !!mapId && shownMapId === mapId;

    const focusId =
        focusPick && focusPick.mapId === mapId && focusPick.base === shownMapId
            ? focusPick.id
            : shownMapId === mapId
              ? world?.focusMarkerId
              : undefined;

    const present = (focusMarkerId?: string) =>
        mapId && void control.send({ action: 'world', mapId, focusMarkerId });

    return {
        maps,
        mapId,
        focusId,
        showing,
        markers: detail?.markers ?? [],
        present,
        pickMap: (id: string) => setMapPick({ base: shownMapId, id }),
        pickFocus: (id: string) => {
            setFocusPick({ base: shownMapId, mapId: mapId as string, id });

            if (showing) present(id || undefined);
        },
        followTravel: (e: TravelMoved) => {
            if (e.kind !== 'travel' && shownMapId === e.fromMapId)
                void control.send({ action: 'world', mapId: e.destMapId });
        },
    };
}
