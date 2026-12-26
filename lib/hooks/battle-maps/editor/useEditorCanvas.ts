'use client';

import { useMemo } from 'react';

import type { useMapEditorDraft } from './useMapEditorDraft';
import type { useMapEditorWorkspace } from './useMapEditorWorkspace';

import { isStampTool, type useMapArtEditor } from '@/lib/hooks/battle-maps/map-art-editor/useMapArtEditor';
import type { EditorGenerator } from '@/lib/hooks/battle-maps/useEditorGenerator';
import { isEdgeTool, isPreviewSafeBackground } from '@/lib/utils/battle/grid';
import { deriveMechanics } from '@/lib/utils/battle/map-art';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

type ArtEditor = ReturnType<typeof useMapArtEditor>;

const isArtEdgeTool = (tool: string) =>
    tool === 'wall' || tool === 'wall-erase' || tool === 'opening';

/** An art scene draws its own floor and walls, only its doors come from the map layer. */
function useShownMap(
    map: BattleMapConfig,
    scene: MapArtScene | null,
    paintingTiles: boolean
) {
    const { cols, rows, gridType, background } = map;

    const doors = useMemo(
        () =>
            scene ? deriveMechanics(scene, { cols, rows, gridType }).doors : null,
        [scene, cols, rows, gridType]
    );

    const hideBackground =
        paintingTiles ||
        !(isPreviewSafeBackground(background) || background === null);

    return useMemo(() => {
        if (doors)
            return { ...map, background: null, walls: [], bars: [], doors };

        return hideBackground ? { ...map, background: null } : map;
    }, [doors, hideBackground, map]);
}

function useArtPreview(
    mapId: string,
    { scene, lights, stamps, revision }: ArtEditor,
    tool: ArtEditor['tool'],
    generated: EditorGenerator['preview']
) {
    return useMemo(() => {
        if (generated)
            return {
                mapId,
                scene: generated.scene,
                revision: revision + generated.revision,
            };

        return scene
            ? {
                  mapId,
                  scene,
                  revision,
                  ...(tool === 'light' && { lights }),
                  ...(isStampTool(tool) && {
                      stamps: { mode: tool, api: stamps },
                  }),
              }
            : null;
    }, [generated, scene, revision, tool, lights, stamps, mapId]);
}

/** Props of `BattleMap` for the open panel and tool of the map editor. */
export function useEditorCanvas({
    mapId,
    draft: { editor },
    workspace: { panel, paintingTiles, tileEditor },
    art,
    generator: { preview: generated },
}: {
    mapId: string;
    draft: ReturnType<typeof useMapEditorDraft>;
    workspace: ReturnType<typeof useMapEditorWorkspace>;
    art: ArtEditor;
    generator: EditorGenerator;
}) {
    const { tool } = editor.state;

    const artTool = panel === 'art' ? art.tool : null;

    const artCellTool =
        artTool !== null && !isArtEdgeTool(artTool) && !isStampTool(artTool);

    const cellPainting =
        paintingTiles ||
        artCellTool ||
        (panel === 'cells' && tool !== null && !isEdgeTool(tool));

    const map = useShownMap(
        editor.state.map,
        generated?.scene ?? art.scene,
        paintingTiles
    );

    const { onStroke: tileStroke, version, chunks } = tileEditor;

    const { onStroke: mapStroke } = editor.actions;

    const { onCellStroke: artStroke } = art;

    const actions = useMemo(() => {
        if (paintingTiles) return { onStroke: tileStroke };

        return { onStroke: artCellTool ? artStroke : mapStroke };
    }, [paintingTiles, artCellTool, tileStroke, artStroke, mapStroke]);

    const look = useMemo(
        () => ({
            className: 'h-full',
            tiles: { mapId, version, seed: mapId, chunks, assets: {} },
        }),
        [mapId, version, chunks]
    );

    const artPreview = useArtPreview(mapId, art, artTool, generated);

    const { edgeEditing } = editor;

    const artEdges = panel === 'art' ? art.edgeEditing : null;

    const editing = useMemo(
        () => ({
            showDefaultBackground: false,
            clickableBlocked: cellPainting,
            strokeTool: cellPainting,
            showBlocked: true,
            edges: panel === 'edges' ? edgeEditing : artEdges,
            doorLocks: true,
            dmView: true,
            art: artPreview,
        }),
        [cellPainting, panel, edgeEditing, artEdges, artPreview]
    );

    return { map, actions, look, editing };
}
