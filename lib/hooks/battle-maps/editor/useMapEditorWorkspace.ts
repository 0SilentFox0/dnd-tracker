'use client';

import { useEffect, useState } from 'react';

import type { useMapEditorDraft } from '@/lib/hooks/battle-maps/editor/useMapEditorDraft';
import { useTileEditor } from '@/lib/hooks/battle-maps/editor/useTileEditor';
import type { useMapArtEditor } from '@/lib/hooks/battle-maps/map-art-editor/useMapArtEditor';
import { useUnsavedChangesGuard } from '@/lib/hooks/common';
import { chordBlocked } from '@/lib/hooks/common/input/shortcut-guard';
import type { BattleMapFull, BattleMapTileChunks } from '@/types/maps/battle-map';

export type EditorPanel = 'background' | 'cells' | 'edges' | 'art' | 'objects';

export type EditorMode = 'map' | 'art' | 'objects';

const ALL_MODES: EditorMode[] = ['map', 'art', 'objects'];

export function panelsForMode({
    hex,
    artActive,
    mode,
}: {
    hex: boolean;
    artActive: boolean;
    mode: EditorMode;
}): EditorPanel[] {
    if (mode === 'art') return ['art'];

    if (mode === 'objects') return hex ? [] : ['objects'];

    return artActive ? ['cells'] : ['background', 'cells', 'edges'];
}

const modeOfPanel = (panel: EditorPanel): EditorMode =>
    panel === 'art' || panel === 'objects' ? panel : 'map';

type ArtHistory = Pick<
    ReturnType<typeof useMapArtEditor>,
    'active' | 'isDirty' | 'undo' | 'redo' | 'setTool'
>;

export function useMapEditorWorkspace(
    source: BattleMapFull,
    draft: ReturnType<typeof useMapEditorDraft>,
    tileData: BattleMapTileChunks,
    art: ArtHistory,
    terrainOwned = false
) {
    const { map } = draft.editor.state;

    const tileEditor = useTileEditor({
        initialChunks: tileData.chunks,
        version: tileData.version,
        mapSize: { cols: map.cols, rows: map.rows },
    });

    const hex = draft.editor.state.grid === 'hex';

    const modes = hex ? ALL_MODES.filter((m) => m !== 'objects') : ALL_MODES;

    const [mode, setMode] = useState<EditorMode>(() =>
        art.active || terrainOwned || !source.map.background ? 'art' : 'map'
    );

    const [lastPanels, setLastPanels] = useState<
        Record<EditorMode, EditorPanel>
    >({
        map: 'background',
        art: 'art',
        objects: 'objects',
    });

    const available = panelsForMode({ hex, artActive: art.active || terrainOwned, mode });

    const remembered = lastPanels[mode];

    const panel = available.includes(remembered)
        ? remembered
        : (available[0] ?? remembered);

    const paintingTiles = !hex && panel === 'objects';

    const paintingArt = panel === 'art' && art.active;

    const history = paintingTiles ? tileEditor : art;

    const { undo, redo } = history;

    const { setTool } = draft.editor.actions;

    const { setTool: setArtTool } = art;

    useEffect(() => {
        if (!paintingTiles && !paintingArt) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (!(event.metaKey || event.ctrlKey) || event.altKey) return;

            if (chordBlocked(event)) return;

            const key = event.key.toLowerCase();

            if (key === 'z') {
                event.preventDefault();

                if (event.shiftKey) redo();
                else undo();
            } else if (key === 'y') {
                event.preventDefault();
                redo();
            }
        };

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [paintingTiles, paintingArt, redo, undo]);

    useUnsavedChangesGuard(draft.isDirty || tileEditor.isDirty || art.isDirty);

    const resetTools = () => {
        setTool(null);
        setArtTool(null);
    };

    const selectMode = (next: EditorMode) => {
        if (!modes.includes(next) || next === mode) return;

        resetTools();
        setMode(next);
    };

    const selectPanel = (next: EditorPanel) => {
        if (hex && next === 'objects') return;

        if (panel !== next) resetTools();

        const nextMode = modeOfPanel(next);

        setMode(nextMode);
        setLastPanels((prev) => ({ ...prev, [nextMode]: next }));
    };

    return {
        tileEditor,
        mode,
        modes,
        selectMode,
        panel,
        selectPanel,
        paintingTiles,
        paintingArt,
    };
}
