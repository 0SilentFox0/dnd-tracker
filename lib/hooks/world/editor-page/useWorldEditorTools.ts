'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { WorldEditorData } from './useWorldEditorData';
import { useWorldMarkerOps } from './useWorldMarkerOps';
import type { useWorldSelection } from './useWorldSelection';

import { useRemoveMarker } from '@/lib/hooks/world/markers/useRemoveMarker';
import {
    MODE_HOME_TOOL,
    MODE_TOOLS,
    useMapDrawing,
    type WorldMode,
} from '@/lib/hooks/world/useMapDrawing';
import { polygonCentroid } from '@/lib/utils/world/geometry';
import type { MapPoint, Polygon } from '@/types/campaign/world';

interface Options {
    mapId: string | null;
    data: WorldEditorData;
    selection: ReturnType<typeof useWorldSelection>;
    closePanel: () => void;
}

export function useWorldEditorTools({
    mapId,
    data,
    selection,
    closePanel,
}: Options) {
    const t = useTranslations('world');

    const { editor, enemyEditor, eyes, detail, moveTarget, markers } = data;

    const { select } = selection.marker;

    const [mode, setModeState] = useState<WorldMode>('build');

    const [redrawId, setRedrawId] = useState<string | null>(null);

    const [snapEnabled, setSnapEnabled] = useState(true);

    const { createMarker, shareEdgePoints, changeVertices } = useWorldMarkerOps(
        { mapId, data, select }
    );

    const drawing = useMapDrawing(
        {
            onPoint: (p) =>
                void createMarker({
                    kind: 'point',
                    x: p.x,
                    y: p.y,
                    name: t('defaults.point'),
                    icon: 'landmark',
                }),
            onZone: (polygon: Polygon) => {
                shareEdgePoints(redrawId, polygon);

                if (redrawId) {
                    void editor.marker.update.mutateOk({
                        id: redrawId,
                        data: { polygon },
                    });
                    setRedrawId(null);
                    drawing.setTool('select');

                    return;
                }

                const c = polygonCentroid(polygon);

                void createMarker({
                    kind: 'zone',
                    x: c.x,
                    y: c.y,
                    polygon,
                    name: t('defaults.zone'),
                });
            },
            onEntry: (p: MapPoint) => {
                if (mapId)
                    void editor.map.update.mutateOk({
                        id: mapId,
                        data: { entryX: p.x, entryY: p.y },
                    });
            },
            onEnemy: async (p: MapPoint) => {
                if (!mapId) return;

                try {
                    const pin = await enemyEditor.create.mutateAsync({
                        name: t('defaults.enemy'),
                        x: p.x,
                        y: p.y,
                    });

                    select(null);
                    selection.enemy.set(pin.id);
                } catch {
                    // create's errorText already notified
                }
            },
            onMove: (p) => {
                if (!detail.isPlaceholderData) moveTarget.pickPoint(p);
            },
        },
        !eyes.asHeroId,
        MODE_TOOLS[mode]
    );

    const { tool, setTool } = drawing;

    useRemoveMarker({
        marker: markers.find((m) => m.id === selection.marker.id),
        editor,
        select,
        hotkey: tool === 'select',
    });

    const snapZones = useMemo(
        () =>
            markers.flatMap((m) =>
                m.kind === 'zone' && m.polygon && m.id !== redrawId
                    ? [m.polygon]
                    : []
            ),
        [markers, redrawId]
    );

    const setMode = useCallback(
        (next: WorldMode) => {
            setModeState(next);
            setRedrawId(null);
            setTool(MODE_HOME_TOOL[next]);
            closePanel();
        },
        [setTool, closePanel]
    );

    const redraw = useCallback(
        (id: string | null) => {
            setRedrawId(id);
            setTool(id ? 'zone' : 'select');
        },
        [setTool]
    );

    return {
        drawing,
        mode: { value: mode, set: setMode },
        snap: {
            zones: snapZones,
            enabled: snapEnabled,
            setEnabled: setSnapEnabled,
        },
        redrawId,
        setRedrawId,
        redraw,
        changeVertices,
    };
}

export type WorldEditorTools = ReturnType<typeof useWorldEditorTools>;
