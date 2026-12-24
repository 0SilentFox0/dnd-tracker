'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { ActiveToolChip } from './editor/ActiveToolChip';
import { BackLink, EditorHeader } from './editor/EditorHeader';
import { EditorSidebar } from './editor/EditorSidebar';
import { MapWorkbench } from './editor/MapWorkbench';

import { BattleMap } from '@/components/battle/map';
import { QueryState } from '@/components/common/states';
import {
    useActiveToolChip,
    useBattleMap,
    useBattleMapTiles,
    useEditorCanvas,
    useEditorGenerator,
    useMapArt,
    useMapArtEditor,
    useMapArtSave,
    useMapEditorDraft,
    useMapEditorWorkspace,
    useTileSave,
    useUvttImport,
} from '@/lib/hooks/battle-maps';
import { useCoarsePointer } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/use-text';
import type {
    BattleMapFull,
    BattleMapTileChunks,
    MapArtRecord,
} from '@/types/battle-map';

const NO_PARTICIPANTS: never[] = [];

function EditorBody({
    campaignId,
    source,
}: {
    campaignId: string;
    source: BattleMapFull;
}) {
    const draft = useMapEditorDraft(campaignId, source);

    const tileQuery = useBattleMapTiles(campaignId, source.id);

    const artQuery = useMapArt(campaignId, source.id);

    return (
        <QueryState query={tileQuery}>
            {(tileData) => (
                <QueryState query={artQuery}>
                    {(record) => (
                        <EditorContent
                            campaignId={campaignId}
                            source={source}
                            draft={draft}
                            data={{ tiles: tileData, art: record }}
                        />
                    )}
                </QueryState>
            )}
        </QueryState>
    );
}

function EditorContent({
    campaignId,
    source,
    draft,
    data,
}: {
    campaignId: string;
    source: BattleMapFull;
    draft: ReturnType<typeof useMapEditorDraft>;
    data: { tiles: BattleMapTileChunks; art: MapArtRecord };
}) {
    const t = useTranslations('maps.editor');

    const text = useText();

    const artEditor = useMapArtEditor({
        initial: data.art.scene,
        map: draft.editor.state.map,
    });

    const artSave = useMapArtSave(campaignId, source.id, draft, artEditor);

    const workspace = useMapEditorWorkspace(
        source,
        draft,
        data.tiles,
        artEditor
    );

    const generator = useEditorGenerator({
        art: artEditor,
        map: draft.editor.state.map,
        visible: workspace.panel === 'art',
    });

    const art = useMemo(
        () => ({
            editor: artEditor,
            save: artSave,
            generator,
            ids: { campaignId, mapId: source.id },
        }),
        [artEditor, artSave, generator, campaignId, source.id]
    );

    const tileSave = useTileSave(
        campaignId,
        source.id,
        workspace.tileEditor,
        draft
    );

    const [fullscreen, setFullscreen] = useState(false);

    const { editor } = draft;

    const { notice } = editor.state;

    const toolChip = useActiveToolChip(editor);

    const { selectPanel } = workspace;

    const { replaceMapFromImport } = editor.actions;

    const uvtt = useUvttImport(
        useCallback(
            (result) => {
                replaceMapFromImport({
                    cols: result.cols,
                    rows: result.rows,
                    background: result.image,
                    backgroundCols: result.backgroundCols,
                    walls: result.walls,
                    doors: result.doors,
                });
                selectPanel('background');
            },
            [replaceMapFromImport, selectPanel]
        )
    );

    const canvas = useEditorCanvas({
        mapId: source.id,
        draft,
        workspace,
        art: artEditor,
        generator,
    });

    return (
        <div className="flex h-[calc(100dvh-var(--app-header-h,89px)-3.5rem-var(--rail-bottom-active,0px))] min-h-0 flex-col gap-3 overflow-hidden p-3">
            <EditorHeader campaignId={campaignId} draft={draft} art={art} />
            {tileSave.isError && workspace.paintingTiles && (
                <p role="alert" className="shrink-0 text-sm text-destructive">
                    {t('tiles.saveFailed')}
                </p>
            )}
            <MapWorkbench
                layout={{
                    className:
                        'flex-1 grid-rows-[minmax(0,1fr)_minmax(14rem,42%)] lg:h-auto',
                }}
                fullscreen={{
                    value: fullscreen,
                    set: setFullscreen,
                    label: t('workbench.fullscreen'),
                }}
                onEscape={toolChip.onEscape}
                toolbar={
                    <ActiveToolChip
                        tool={toolChip.tool}
                        onClear={toolChip.onClear}
                    />
                }
                notice={
                    notice
                        ? text(notice)
                        : artEditor.notice
                          ? text(artEditor.notice)
                          : draft.justSaved
                            ? t('saved')
                            : null
                }
                canvas={
                    <BattleMap participants={NO_PARTICIPANTS} {...canvas} />
                }
                sidebar={
                    <EditorSidebar
                        draft={draft}
                        workspace={workspace}
                        uvtt={uvtt}
                        tileSave={tileSave}
                        art={art}
                        onSelectPanel={selectPanel}
                    />
                }
            />
        </div>
    );
}

export function MapEditorScreen({
    campaignId,
    mapId,
}: {
    campaignId: string;
    mapId: string;
}) {
    const t = useTranslations('maps.editor');

    const touch = useCoarsePointer();

    const query = useBattleMap(campaignId, mapId);

    if (touch)
        return (
            <div className="space-y-3 p-4">
                <BackLink campaignId={campaignId} />
                <p className="text-sm text-hud-muted">{t('desktopOnly')}</p>
            </div>
        );

    return (
        <QueryState query={query}>
            {(source) => <EditorBody campaignId={campaignId} source={source} />}
        </QueryState>
    );
}
