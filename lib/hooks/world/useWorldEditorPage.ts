'use client';

import { useCallback, useMemo } from 'react';

import { useWorldEditorActions } from './editor-page/useWorldEditorActions';
import { useWorldEditorCards } from './editor-page/useWorldEditorCards';
import { useWorldEditorHandlers } from './editor-page/useWorldEditorHandlers';
import { useWorldEditorTools } from './editor-page/useWorldEditorTools';
import { useWorldEditorView } from './editor-page/useWorldEditorView';
import {
    useWorldDialogs,
    useWorldEditorData,
    useWorldSelection,
} from './editor-page';
import type { WorldEditorCtx } from './types';

interface Options {
    campaignId: string;
    mapId: string | null;
    initialSelectedId?: string;
}

export function useWorldEditorPage({
    campaignId,
    mapId,
    initialSelectedId,
}: Options) {
    const data = useWorldEditorData(campaignId, mapId);

    const selection = useWorldSelection({ mapId, initialSelectedId });

    const dialogs = useWorldDialogs();

    const { select } = selection.marker;

    const setEnemyId = selection.enemy.set;

    const setDetailsOpen = dialogs.details.set;

    const closePanel = useCallback(() => {
        select(null);
        setEnemyId(null);
        setDetailsOpen(false);
    }, [select, setEnemyId, setDetailsOpen]);

    const tools = useWorldEditorTools({ mapId, data, selection, closePanel });

    const { focus, focusPoint, fullscreen } = useWorldEditorView({
        data,
        tools,
        selection,
        details: dialogs.details,
    });

    const actions = useWorldEditorActions({
        data,
        tools,
        closePanel,
        focusPoint,
    });

    const handlers = useWorldEditorHandlers({
        data,
        tools,
        selection,
        openMap: actions.openMap,
    });

    const { card, enemy, openDetails } = useWorldEditorCards({
        data,
        tools,
        selection,
        details: dialogs.details,
        view: { exitFullscreen: fullscreen.exit, focusPoint },
    });

    const { maps, detail, roster, editor, eyes, moveTarget } = data;

    const { drawing, redrawId, redraw } = tools;

    const selectedId = selection.marker.id;

    const ctx: WorldEditorCtx = useMemo(
        () => ({
            campaignId,
            detail: detail.data ?? null,
            maps: maps.data ?? [],
            editor,
            selectedId,
            select,
            openMap: actions.openMap,
            tool: drawing.tool,
            setTool: drawing.setTool,
            redrawId,
            redraw,
        }),
        [
            campaignId,
            detail.data,
            maps.data,
            editor,
            selectedId,
            select,
            actions.openMap,
            drawing.tool,
            drawing.setTool,
            redrawId,
            redraw,
        ]
    );

    return {
        ctx,
        data: { maps, detail, roster },
        tools: {
            eyes,
            drawing,
            moveTarget,
            editor,
            mode: tools.mode,
            snap: tools.snap,
        },
        selected: { id: selectedId, select, close: closePanel },
        dialogs: {
            create: dialogs.create,
            details: dialogs.details,
            tree: dialogs.tree,
        },
        actions: {
            openMap: actions.openMap,
            changeEyes: actions.changeEyes,
            openDetails,
            focusMarker: actions.focusMarker,
        },
        view: { focus, fullscreen },
        handlers,
        card,
        enemy,
        layers: { ...data.layers, panel: dialogs.layersPanel },
    };
}
