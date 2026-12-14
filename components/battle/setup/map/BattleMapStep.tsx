'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Grid3x3, Library } from 'lucide-react';

import { useMapModeFlags } from './sections/ModeSection';
import { BattleMapSidebar } from './BattleMapSidebar';
import { GeneratorWorkbench } from './GeneratorWorkbench';
import { LibraryMapGrid } from './LibraryMapGrid';
import { MapQuickStart, type MapQuickStartAction } from './MapQuickStart';
import { type MapSource, MapSourceChoice } from './MapSourceChoice';
import { SaveToLibraryButton } from './SaveToLibraryButton';

import { BattleMap } from '@/components/battle/map';
import { HudSection } from '@/components/hud/form';
import { ActiveToolChip } from '@/components/maps/editor/ActiveToolChip';
import { MapWorkbench } from '@/components/maps/editor/MapWorkbench';
import { UvttImportSection } from '@/components/maps/editor/UvttImportSection';
import { Button } from '@/components/ui/button';
import { HiddenFileInput } from '@/components/ui/file-button';
import { useActiveToolChip, useUvttImport } from '@/lib/hooks/battle-maps';
import {
    type BattleLibraryMap,
    type BattleMapEditor,
    useBattleMapSections,
} from '@/lib/hooks/battles';
import { useCoarsePointer } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/use-text';
import {
    isEdgeTool,
    isFreshMap,
    isPreviewSafeBackground,
} from '@/lib/utils/battle/grid';

const NO_PARTICIPANTS: never[] = [];

const LEFT_RAIL = { sidebarSide: 'left' } as const;

function MapCanvas({ editor }: { editor: BattleMapEditor }) {
    const { map, tool } = editor.state;

    const { actions } = editor;

    const cellTool = tool !== null && !isEdgeTool(tool);

    const previewMap = useMemo(
        () =>
            isPreviewSafeBackground(map.background) || map.background === null
                ? map
                : { ...map, background: null },
        [map]
    );

    const { look } = editor;

    const lookClick = look?.active ? look.slot.clickCell : undefined;

    const mapActions = useMemo(
        () => ({ onStroke: actions.onStroke, onCellClick: lookClick }),
        [actions.onStroke, lookClick]
    );

    const editing = useMemo(
        () => ({
            clickableBlocked: cellTool,
            strokeTool: cellTool,
            showBlocked: true,
            edges: editor.edgeEditing,
            look: look?.editing ?? null,
            doorLocks: true,
            dmView: true,
        }),
        [cellTool, editor.edgeEditing, look?.editing]
    );

    return (
        <BattleMap
            map={previewMap}
            participants={NO_PARTICIPANTS}
            actions={mapActions}
            look={{ className: 'h-full' }}
            editing={editing}
        />
    );
}

function OwnMap({
    campaignId,
    editor,
    generate,
}: {
    campaignId: string;
    editor: BattleMapEditor;
    generate: { enabled: boolean; onDone: (mapId: string) => void };
}) {
    const t = useTranslations('battleSetup.map');

    const tUvtt = useTranslations('maps.editor');

    const text = useText();

    const toolChip = useActiveToolChip(editor);

    const touch = useCoarsePointer();

    const { hasModes, hidesTerrain } = useMapModeFlags(editor);

    const sections = useBattleMapSections(editor, {
        touch,
        hasModes,
        hidesTerrain,
    });

    const { select } = sections;

    const [fullscreen, setFullscreen] = useState(false);

    const [started, setStarted] = useState(false);

    const [generating, setGenerating] = useState(false);

    const { map, notice } = editor.state;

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
                setStarted(true);
                select('background');
            },
            [replaceMapFromImport, select]
        )
    );

    const uvttInput = useRef<HTMLInputElement>(null);

    const quickStart = (action: MapQuickStartAction) => {
        if (action === 'generate') return setGenerating(true);

        if (action === 'uvtt') return uvttInput.current?.click();

        setStarted(true);

        if (typeof action === 'object') {
            editor.actions.startPlainGrid();
            editor.actions.setMode(action.mode, true);
            select('mode');
        } else if (action === 'grid') editor.actions.startPlainGrid();
        else select('background');
    };

    if (generating)
        return (
            <GeneratorWorkbench
                campaignId={campaignId}
                onSaved={generate.onDone}
                onCancel={() => setGenerating(false)}
            />
        );

    return (
        <MapWorkbench
            fullscreen={{
                value: fullscreen,
                set: setFullscreen,
                label: t('fullscreen'),
            }}
            layout={LEFT_RAIL}
            onEscape={() => {
                if (toolChip.onEscape()) return true;

                if (sections.active !== 'motion') return false;

                select('grid');

                return true;
            }}
            toolbar={
                <div className="flex flex-wrap items-center gap-2">
                    <ActiveToolChip
                        tool={toolChip.tool}
                        onClear={toolChip.onClear}
                    />
                    <div className="pointer-events-auto">
                        <SaveToLibraryButton
                            campaignId={campaignId}
                            editor={editor}
                        />
                    </div>
                </div>
            }
            notice={notice ? text(notice) : null}
            canvas={
                <>
                    <MapCanvas editor={editor} />
                    <HiddenFileInput
                        ref={uvttInput}
                        accept=".dd2vtt,.uvtt,application/json"
                        inputLabel={tUvtt('import.chooseFile')}
                        onFile={uvtt.importFile}
                    />
                    {!started && isFreshMap(map) ? (
                        <MapQuickStart
                            onPick={quickStart}
                            canGenerate={generate.enabled}
                        />
                    ) : null}
                </>
            }
            sidebar={
                <BattleMapSidebar
                    editor={editor}
                    sections={sections}
                    uvtt={
                        <UvttImportSection
                            error={uvtt.error}
                            warnings={uvtt.warnings}
                            onFile={uvtt.importFile}
                            showPicker={false}
                        />
                    }
                />
            }
        />
    );
}

export function BattleMapStep({
    campaignId,
    editor,
    library,
}: {
    campaignId: string;
    editor: BattleMapEditor;
    library: BattleLibraryMap;
}) {
    const t = useTranslations('battleSetup.map');

    const [libraryChosen, setLibraryChosen] = useState(false);

    const source: MapSource =
        library.selectedId || libraryChosen
            ? 'library'
            : editor.state.enabled
              ? 'own'
              : 'none';

    const choose = (next: MapSource) => {
        setLibraryChosen(next === 'library');

        if (next !== 'library' && library.selectedId) void library.select(null);

        editor.actions.setEnabled(next === 'own');
    };

    return (
        <HudSection title={t('title')} className="space-y-4">
            <MapSourceChoice
                value={source}
                onChange={choose}
                libraryVisible={library.visible}
            />
            {source === 'none' ? (
                <div className="ds-inset space-y-3 rounded-lg p-4">
                    <h3 className="text-sm font-semibold text-hud-ink">
                        {t('noMap.title')}
                    </h3>
                    <p className="text-sm text-hud-muted">
                        {t('noMap.description')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" onClick={() => choose('own')}>
                            <Grid3x3
                                aria-hidden="true"
                                className="mr-2 h-4 w-4"
                            />
                            {t('source.own')}
                        </Button>
                        {library.visible ? (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => choose('library')}
                            >
                                <Library
                                    aria-hidden="true"
                                    className="mr-2 h-4 w-4"
                                />
                                {t('source.library')}
                            </Button>
                        ) : null}
                    </div>
                </div>
            ) : source === 'own' ? (
                <OwnMap
                    campaignId={campaignId}
                    editor={editor}
                    generate={{
                        enabled: library.canGenerate,
                        onDone: (mapId) => {
                            choose('library');
                            void library.select(mapId);
                        },
                    }}
                />
            ) : (
                <LibraryMapGrid
                    library={library}
                    campaignId={campaignId}
                    onClear={() => setLibraryChosen(false)}
                />
            )}
        </HudSection>
    );
}
