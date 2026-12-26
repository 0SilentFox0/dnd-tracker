'use client';

import { useCallback } from 'react';

import type { WorldEditorData } from './useWorldEditorData';
import type { useWorldSelection } from './useWorldSelection';

import { insertSharedPoints } from '@/lib/utils/world/zones/snap';
import type { CreateWorldMarkerData, Polygon } from '@/types/campaign/world';

interface Options {
    mapId: string | null;
    data: WorldEditorData;
    select: ReturnType<typeof useWorldSelection>['marker']['select'];
}

export function useWorldMarkerOps({ mapId, data, select }: Options) {
    const { editor, markers, detail, layers } = data;

    const createMarker = async (body: Omit<CreateWorldMarkerData, 'mapId'>) => {
        if (!mapId) return;

        try {
            select(
                (
                    await editor.marker.create.mutateAsync({
                        mapId,
                        layerId: layers.active.id ?? undefined,
                        ...body,
                    })
                ).id
            );
        } catch {
            // create's errorText already notified
        }
    };

    const mapAspect = detail.data
        ? detail.data.map.height / detail.data.map.width
        : 1;

    const shareEdgePoints = useCallback(
        (selfId: string | null, ring: Polygon) => {
            const neighbours = markers.flatMap((m) =>
                m.kind === 'zone' && m.polygon && m.id !== selfId
                    ? [{ id: m.id, polygon: m.polygon }]
                    : []
            );

            for (const n of insertSharedPoints(ring, neighbours, mapAspect))
                void editor.marker.update.mutateOk({
                    id: n.id,
                    data: { polygon: n.polygon },
                });
        },
        [markers, mapAspect, editor.marker.update]
    );

    const changeVertices = useCallback(
        (id: string, polygon: Polygon) => {
            void editor.marker.update.mutateOk({ id, data: { polygon } });
            shareEdgePoints(id, polygon);
        },
        [editor.marker.update, shareEdgePoints]
    );

    return { createMarker, shareEdgePoints, changeVertices };
}
