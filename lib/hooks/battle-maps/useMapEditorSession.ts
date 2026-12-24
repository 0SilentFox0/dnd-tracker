'use client';

import { useEditorGenerator } from './useEditorGenerator';
import { useMapArtEditor } from './useMapArtEditor';
import { useMapArtSave } from './useMapArtSave';
import type { useMapEditorDraft } from './useMapEditorDraft';
import { useMapEditorWorkspace } from './useMapEditorWorkspace';
import { useTerrainEntry } from './useTerrainEntry';
import { useTileSave } from './useTileSave';

import type {
    BattleMapFull,
    BattleMapTileChunks,
    MapArtRecord,
} from '@/types/battle-map';
import type { TerrainScene } from '@/types/terrain';

export interface MapEditorSessionInput {
    campaignId: string;
    source: BattleMapFull;
    draft: ReturnType<typeof useMapEditorDraft>;
    data: { tiles: BattleMapTileChunks; art: MapArtRecord };
    terrain: { scene: TerrainScene | null; openPainter(): void };
}

/** Everything one opened map is edited with: art, objects, generator and the way into the terrain painter. */
export function useMapEditorSession({
    campaignId,
    source,
    draft,
    data,
    terrain,
}: MapEditorSessionInput) {
    const painted = !!terrain.scene;

    const { map } = draft.editor.state;

    const editor = useMapArtEditor({
        // art left from before the terrain is history: the server refuses to save it
        initial: painted ? null : data.art.scene,
        map,
    });

    const save = useMapArtSave(campaignId, source.id, draft, editor);

    const workspace = useMapEditorWorkspace(
        source,
        draft,
        data.tiles,
        editor,
        painted
    );

    const { tileEditor } = workspace;

    const generator = useEditorGenerator({
        art: editor,
        map,
        visible: workspace.panel === 'art',
    });

    const tileSave = useTileSave(campaignId, source.id, tileEditor, draft);

    const entry = useTerrainEntry({
        map,
        scene: terrain.scene,
        hasArt: !!data.art.scene,
        dirty:
            draft.isDirty ||
            draft.isSaving ||
            editor.isDirty ||
            save.isSaving ||
            tileEditor.isDirty ||
            tileSave.isPending,
        onOpen: terrain.openPainter,
    });

    return {
        art: {
            editor,
            save,
            generator,
            terrain: entry,
            ids: { campaignId, mapId: source.id },
        },
        workspace,
        tileSave,
    };
}
