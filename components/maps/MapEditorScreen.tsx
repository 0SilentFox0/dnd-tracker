'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { ActiveToolChip } from './editor/ActiveToolChip';
import { BackLink, EditorHeader } from './editor/EditorHeader';
import { EditorSidebar } from './editor/EditorSidebar';
import { MapWorkbench } from './editor/MapWorkbench';

import { BattleMap } from '@/components/battle/map';
import { LoadingState, QueryState } from '@/components/common/states';
import { LazyBattleTerrainEditor } from '@/components/terrain/battle/LazyBattleTerrainEditor';
import {
    fitsTerrainPainter,
    type MapEditorSessionInput,
    useActiveToolChip,
    useBattleMap,
    useEditorCanvas,
    useMapEditorData,
    useMapEditorSession,
    useTerrainPainter,
    useUvttImport,
} from '@/lib/hooks/battle-maps';
import { useCoarsePointer } from '@/lib/hooks/common';
import { useBattleTerrain } from '@/lib/hooks/terrain';
import { useText } from '@/lib/i18n/react/use-text';
import type { BattleMapFull } from '@/types/maps/battle-map';
import type { TerrainScene } from '@/types/maps/terrain';

const NO_PARTICIPANTS: never[] = [];

function EditorBody({
    campaignId,
    source,
    terrain,
    onReload,
}: {
    campaignId: string;
    source: BattleMapFull;
    terrain: MapEditorSessionInput['terrain'];
    onReload: () => void;
}) {
    const query = useMapEditorData(campaignId, source.id);

    return (
        <QueryState query={query}>
            {(data) => (
                <EditorContent
                    campaignId={campaignId}
                    source={source}
                    data={data}
                    terrain={terrain}
                    onReload={onReload}
                />
            )}
        </QueryState>
    );
}

/** A saved map can still have a picture of what it was before: that is said instead of a plain "saved". */
function useSavedText({ editor, save, terrain }: ReturnType<typeof useMapEditorSession>['art']) {
    const t = useTranslations('maps.editor');

    const tTerrain = useTranslations('terrainEntry');

    if (terrain.resized) return tTerrain('resized');

    return editor.active && !editor.isDirty && save.needsBake ? t('art.bakeStale') : t('saved');
}

function EditorContent(session: MapEditorSessionInput) {
    const t = useTranslations('maps.editor');

    const text = useText();

    const { draft, art, workspace, tileSave } = useMapEditorSession(session);

    const savedText = useSavedText(art);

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
        mapId: session.source.id,
        draft,
        workspace,
        art: art.editor,
        generator: art.generator,
    });

    return (
        <div className="flex h-[calc(100dvh-var(--app-header-h,89px)-3.5rem-var(--rail-bottom-active,0px))] min-h-0 flex-col gap-3 overflow-hidden p-3">
            <EditorHeader
                campaignId={session.campaignId}
                draft={draft}
                art={art}
            />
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
                        : art.editor.notice
                          ? text(art.editor.notice)
                          : draft.justSaved
                            ? savedText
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

function MapSession({
    campaignId,
    source,
    scene,
    onReload,
}: {
    campaignId: string;
    source: BattleMapFull;
    scene: TerrainScene | null;
    onReload: () => void;
}) {
    const painter = useTerrainPainter({
        campaignId,
        mapId: source.id,
        startOpen: !!scene && fitsTerrainPainter(source.map),
    });

    if (painter.stage === 'painter')
        return (
            <LazyBattleTerrainEditor
                campaignId={campaignId}
                mapId={source.id}
                mapName={source.name}
                getSaveBase={painter.getSaveBase}
                onClose={painter.close}
            />
        );

    if (painter.stage === 'reloading') return <LoadingState />;

    return (
        <EditorBody
            campaignId={campaignId}
            source={source}
            terrain={{ scene, openPainter: painter.open }}
            onReload={onReload}
        />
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

    const map = useBattleMap(campaignId, mapId);

    const terrain = useBattleTerrain(campaignId, mapId, !touch);

    const [opened, setOpened] = useState(0);

    const reload = async () => {
        await Promise.all([map.refetch(), terrain.refetch()]);
        setOpened((n) => n + 1);
    };

    if (touch)
        return (
            <div className="space-y-3 p-4">
                <BackLink campaignId={campaignId} />
                <p className="text-sm text-hud-muted">{t('desktopOnly')}</p>
            </div>
        );

    // loaded data outlives a failed refetch: an error screen here would drop the unsaved edits below;
    // a copy cached by an earlier visit is older than what that visit saved
    if (!map.data || !map.isFetchedAfterMount)
        return <QueryState query={map}>{() => <LoadingState />}</QueryState>;

    if (!terrain.data)
        return <QueryState query={terrain}>{() => <LoadingState />}</QueryState>;

    return (
        <MapSession
            key={`${mapId}:${opened}`}
            campaignId={campaignId}
            source={map.data}
            scene={terrain.data.scene}
            onReload={() => void reload()}
        />
    );
}
