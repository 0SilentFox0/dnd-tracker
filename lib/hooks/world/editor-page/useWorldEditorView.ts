'use client';

import { useCallback } from 'react';

import type { useWorldDialogs } from './useWorldDialogs';
import type { WorldEditorData } from './useWorldEditorData';
import type { WorldEditorTools } from './useWorldEditorTools';
import { useWorldEscapeKey } from './useWorldEscapeKey';
import type { useWorldSelection } from './useWorldSelection';

import { useMapFocus } from '@/lib/hooks/world/play/useMapFocus';
import { useMapFullscreen } from '@/lib/hooks/world/play/useMapFullscreen';
import { MODE_HOME_TOOL } from '@/lib/hooks/world/useMapDrawing';

interface Options {
    mapId: string | null;
    data: WorldEditorData;
    tools: WorldEditorTools;
    selection: ReturnType<typeof useWorldSelection>;
    details: ReturnType<typeof useWorldDialogs>['details'];
}

export function useWorldEditorView({
    mapId,
    data,
    tools,
    selection,
    details,
}: Options) {
    const { focus, focusPoint } = useMapFocus(
        `${mapId}:${data.eyes.asHeroId}`
    );

    const fullscreen = useMapFullscreen();

    const { select } = selection.marker;

    const setDetailsOpen = details.set;

    const { tool, draft } = tools.drawing;

    const clearSelection = useCallback(() => select(null), [select]);

    const closeDetails = useCallback(
        () => setDetailsOpen(false),
        [setDetailsOpen]
    );

    useWorldEscapeKey({
        state: {
            details: tool === 'select' && !data.eyes.asHeroId && details.open,
            drawing:
                !data.eyes.asHeroId &&
                (tool !== MODE_HOME_TOOL[tools.mode.value] || draft.length > 0),
            full: fullscreen.full,
            selection: selection.marker.id !== null,
        },
        actions: {
            closeDetails,
            exitFullscreen: fullscreen.exit,
            clearSelection,
        },
    });

    return { focus, focusPoint, fullscreen };
}
