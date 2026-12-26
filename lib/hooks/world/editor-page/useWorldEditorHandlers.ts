'use client';

import type { WorldEditorData } from './useWorldEditorData';
import type { WorldEditorTools } from './useWorldEditorTools';
import type { useWorldSelection } from './useWorldSelection';

import type { MapPoint } from '@/types/campaign/world';

interface Options {
    data: WorldEditorData;
    tools: WorldEditorTools;
    selection: ReturnType<typeof useWorldSelection>;
    openMap: (id: string) => void;
}

export function useWorldEditorHandlers({
    data,
    tools,
    selection,
    openMap,
}: Options) {
    const { editor, enemyEditor, detail, moveTarget, markers } = data;

    const { drawing, changeVertices } = tools;

    const { tool } = drawing;

    const { select } = selection.marker;

    const setEnemyId = selection.enemy.set;

    return {
        ...drawing.handlers,
        onVertexChange: changeVertices,
        onMapClick: (p: MapPoint) => {
            setEnemyId(null);

            if (tool === 'select') select(null);
            else drawing.handlers.onMapClick(p);
        },
        onEnemyClick: (id: string) => {
            if (tool !== 'select' && tool !== 'move') return;

            select(null);
            setEnemyId(id);
        },
        onEnemyDrag:
            tool === 'select' || tool === 'move'
                ? (id: string, p: MapPoint) =>
                      void enemyEditor.update.mutateOk({
                          id,
                          data: { x: p.x, y: p.y },
                      })
                : undefined,
        onMarkerClick: (id: string) => {
            if (tool === 'select') {
                setEnemyId(null);
                select(id);
            } else if (tool === 'move' && !detail.isPlaceholderData)
                moveTarget.pickMarker(id);
        },
        onMarkerDoubleClick: (id: string) => {
            const child = markers.find((m) => m.id === id)?.childMapId;

            if (child) openMap(child);
        },
        onMarkerDrag:
            tool === 'select' || tool === 'point'
                ? (id: string, p: MapPoint) =>
                      void editor.marker.update.mutateOk({
                          id,
                          data: { x: p.x, y: p.y },
                      })
                : undefined,
    };
}
