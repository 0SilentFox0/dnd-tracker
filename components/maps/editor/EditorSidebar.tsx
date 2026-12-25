'use client';

import { useTranslations } from 'next-intl';

import { ArtPanel } from './art/ArtPanel';
import { MODE_LABEL_KEY, PANEL_ICONS } from './editor-icons';
import { EditorModeTabs } from './EditorModeTabs';
import { TilePalettePanel } from './TilePalettePanel';
import { UvttImportSection } from './UvttImportSection';
import { useWorkbenchAside } from './workbench-aside';

import { MapBackgroundSection } from '@/components/battle/setup/map/shared/MapBackgroundSection';
import {
    ART_CELL_TOOLS,
    MapCellToolsSection,
} from '@/components/battle/setup/map/shared/MapCellToolsSection';
import {
    DoorToolOptions,
    EDGE_TOOLS,
    ToolButtons,
} from '@/components/battle/setup/map/shared/MapToolButtons';
import {
    MapToolTabs,
    type ToolTabGroup,
} from '@/components/battle/setup/map/shared/MapToolTabs';
import { Button } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import {
    type EditorGenerator,
    type EditorMode,
    type EditorPanel,
    panelsForMode,
    type TerrainEntry,
    useDetachMapArt,
    useMapArtEditor,
    useMapArtSave,
    useMapEditorDraft,
    useMapEditorWorkspace,
    useTileSave,
    useUvttImport,
} from '@/lib/hooks/battle-maps';
import { type SaveStatus, usePendingSaveStatus } from '@/lib/hooks/common';

function ModeActions({
    mode,
    artActive,
    history,
    tiles,
}: {
    mode: EditorMode;
    artActive: boolean;
    history: {
        canUndo: boolean;
        canRedo: boolean;
        undo: () => void;
        redo: () => void;
    };
    tiles: { status: SaveStatus; dirty: boolean; onSave: () => void };
}) {
    const t = useTranslations('maps.editor');

    const tTiles = useTranslations('maps.editor.tiles');

    if (mode === 'map' || (mode === 'art' && !artActive)) return null;

    return (
        <div className="mt-2 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!history.canUndo}
                    onClick={history.undo}
                >
                    {tTiles('undo')}
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!history.canRedo}
                    onClick={history.redo}
                >
                    {tTiles('redo')}
                </Button>
                {mode === 'objects' && (
                    <SaveButton
                        type="button"
                        size="sm"
                        status={tiles.status}
                        label={tTiles('save')}
                        dirty={tiles.dirty}
                        onClick={tiles.onSave}
                    />
                )}
            </div>
            {mode === 'objects' && (
                <p className="text-xs text-hud-muted">
                    {t('modes.objectsHint')}
                </p>
            )}
        </div>
    );
}

function PanelIntro({ panel, painted }: { panel: EditorPanel; painted: boolean }) {
    const t = useTranslations('maps.editor');

    return (
        <div className="my-3 rounded-lg border border-hud-rule bg-black/20 px-3 py-2">
            <h2 className="text-sm font-semibold text-hud-ink">
                {t(`panels.${panel}`)}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-hud-ink/80">
                {t(`panelDescription.${panel === 'art' && painted ? 'terrain' : panel}`)}
            </p>
        </div>
    );
}

export function EditorSidebar({
    draft,
    workspace,
    uvtt,
    tileSave,
    art,
    onSelectPanel,
}: {
    draft: ReturnType<typeof useMapEditorDraft>;
    workspace: ReturnType<typeof useMapEditorWorkspace>;
    uvtt: ReturnType<typeof useUvttImport>;
    tileSave: ReturnType<typeof useTileSave>;
    art: {
        editor: ReturnType<typeof useMapArtEditor>;
        save: ReturnType<typeof useMapArtSave>;
        generator: EditorGenerator;
        terrain: TerrainEntry;
        detaching: ReturnType<typeof useDetachMapArt>;
    };
    onSelectPanel: (panel: EditorPanel) => void;
}) {
    const t = useTranslations('maps.editor');

    const { editor } = draft;

    const { panel, mode, tileEditor } = workspace;

    const hex = editor.state.grid === 'hex';

    const { owned } = art.terrain;

    const drawn = art.editor.active || owned;

    const panels = panelsForMode({ hex, artActive: drawn, mode });

    const groups: ToolTabGroup[] = [
        {
            key: mode,
            label: t(MODE_LABEL_KEY[mode]),
            items: panels.map((id) => ({
                id,
                label: t(`panels.${id}`),
                icon: PANEL_ICONS[id],
            })),
        },
    ];

    const tileStatus = usePendingSaveStatus({
        isPending: tileSave.isPending,
        failed: tileSave.isError,
    });

    const scrollRoot = useWorkbenchAside();

    return (
        <Tabs
            value={panel}
            onValueChange={(value) => onSelectPanel(value as EditorPanel)}
            className="min-w-0"
        >
            <EditorModeTabs
                mode={mode}
                modes={workspace.modes}
                dirty={{
                    map: draft.isDirty,
                    art: art.editor.isDirty,
                    objects: tileEditor.isDirty,
                }}
                onSelect={workspace.selectMode}
            />
            <ModeActions
                mode={mode}
                artActive={art.editor.active}
                history={mode === 'objects' ? tileEditor : art.editor}
                tiles={{
                    status: tileStatus,
                    dirty: tileEditor.isDirty,
                    onSave: tileSave.save,
                }}
            />
            {panels.length > 1 && (
                <MapToolTabs
                    groups={groups}
                    active={panel}
                    ariaLabel={t('sidebar')}
                    scrollRoot={scrollRoot}
                    toolsLabel={t('toolsBar')}
                />
            )}
            {hex && (
                <p className="mt-2 text-xs text-hud-muted">{t('hexHint')}</p>
            )}
            <PanelIntro panel={panel} painted={owned} />
            <TabsContent value="background" aria-labelledby={undefined}>
                <UvttImportSection
                    error={uvtt.error}
                    warnings={uvtt.warnings}
                    onFile={uvtt.importFile}
                />
                <MapBackgroundSection editor={editor} />
            </TabsContent>
            <TabsContent value="cells" aria-labelledby={undefined}>
                <MapCellToolsSection
                    editor={editor}
                    tools={drawn ? ART_CELL_TOOLS : undefined}
                />
            </TabsContent>
            <TabsContent value="edges" aria-labelledby={undefined}>
                <div className="space-y-2">
                    <ToolButtons
                        tools={EDGE_TOOLS}
                        tool={editor.state.tool}
                        onPick={editor.actions.setTool}
                    />
                    <DoorToolOptions editor={editor} />
                </div>
            </TabsContent>
            <TabsContent value="art" aria-labelledby={undefined}>
                <ArtPanel
                    art={art.editor}
                    artSave={art.save}
                    generator={art.generator}
                    terrain={art.terrain}
                    detaching={art.detaching}
                />
            </TabsContent>
            {!hex && (
                <TabsContent value="objects" aria-labelledby={undefined}>
                    <TilePalettePanel workspace={workspace} />
                </TabsContent>
            )}
        </Tabs>
    );
}
