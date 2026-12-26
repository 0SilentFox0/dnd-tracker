'use client';

import { useState } from 'react';

import { useMapEditorDraft } from './useMapEditorDraft';
import { useMapEditorWorkspace } from './useMapEditorWorkspace';
import { useMapWrites } from './useMapWrites';
import { useTerrainEntry } from './useTerrainEntry';
import { useTileSave } from './useTileSave';

import { useDetachMapArt } from '@/lib/hooks/battle-maps/map-art-editor/useDetachMapArt';
import { useMapArtEditor } from '@/lib/hooks/battle-maps/map-art-editor/useMapArtEditor';
import { useMapArtSave } from '@/lib/hooks/battle-maps/map-art-editor/useMapArtSave';
import { useEditorGenerator } from '@/lib/hooks/battle-maps/useEditorGenerator';
import { useSingleFlight } from '@/lib/hooks/common';
import type {
    BattleMapFull,
    BattleMapTileChunks,
    MapArtRecord,
} from '@/types/maps/battle-map';
import type { TerrainScene } from '@/types/maps/terrain';

export interface MapEditorSessionInput {
    campaignId: string;
    source: BattleMapFull;
    data: { tiles: BattleMapTileChunks; art: MapArtRecord };
    terrain: { scene: TerrainScene | null; openPainter(): void };
    /** Opens the stored map again, dropping the edits of this session. */
    onReload?: () => void;
}

/** Everything one opened map is edited with: map, art, objects, generator and the way into the terrain painter. */
export function useMapEditorSession({
    campaignId,
    source,
    data,
    terrain,
    onReload,
}: MapEditorSessionInput) {
    const painted = !!terrain.scene;

    const ids = { campaignId, mapId: source.id };

    const [record, setRecord] = useState(data.art);

    const writes = useMapWrites(
        ids,
        { version: source.version, sceneVersion: record.sceneVersion, name: source.name },
        onReload
    );

    const draft = useMapEditorDraft(campaignId, source, writes, record.bakedUrl);

    const { map } = draft.editor.state;

    const editor = useMapArtEditor({
        // art left from before the terrain is history: the server refuses to save it
        initial: painted ? null : data.art.scene,
        map,
    });

    // the art is either saved or detached, never both at once
    const singleFlight = useSingleFlight();

    const artWrites = { singleFlight, draft, art: editor, setRecord };

    const save = useMapArtSave(ids, { ...artWrites, writes, record });

    const detaching = useDetachMapArt(ids, { ...artWrites, write: writes.write });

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

    const tileSave = useTileSave(ids, {
        writes,
        tileEditor,
        savedSize: draft.savedSize,
    });

    const entry = useTerrainEntry({
        map,
        scene: terrain.scene,
        hasArt: !!record.scene,
        dirty:
            draft.isDirty ||
            draft.isSaving ||
            editor.isDirty ||
            save.isSaving ||
            detaching.isPending ||
            tileEditor.isDirty ||
            tileSave.isPending,
        onOpen: terrain.openPainter,
    });

    return {
        draft,
        art: { editor, save, detaching, generator, terrain: entry },
        workspace,
        tileSave,
    };
}
