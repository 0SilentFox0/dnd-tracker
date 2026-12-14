'use client';

import { useTranslations } from 'next-intl';

import { ArtPanel } from './art/ArtPanel';
import { PANEL_ICONS, panelsFor } from './editor-icons';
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
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import type {
    EditorGenerator,
    EditorPanel,
    useMapArtEditor,
    useMapArtSave,
    useMapEditorDraft,
    useMapEditorWorkspace,
    useUvttImport,
} from '@/lib/hooks/battle-maps';

export function EditorSidebar({
    draft,
    workspace,
    uvtt,
    art,
    onSelectPanel,
}: {
    draft: ReturnType<typeof useMapEditorDraft>;
    workspace: ReturnType<typeof useMapEditorWorkspace>;
    uvtt: ReturnType<typeof useUvttImport>;
    art: {
        editor: ReturnType<typeof useMapArtEditor>;
        save: ReturnType<typeof useMapArtSave>;
        generator: EditorGenerator;
        ids: { campaignId: string; mapId: string };
    };
    onSelectPanel: (panel: EditorPanel) => void;
}) {
    const t = useTranslations('maps.editor');

    const { editor } = draft;

    const { panel } = workspace;

    const hex = editor.state.grid === 'hex';

    const panels = panelsFor({ hex, artActive: art.editor.active });

    const firstPaint = panels.find((p) => p !== 'background' && p !== 'cells');

    const item = (id: EditorPanel) => ({
        id,
        label: t(`panels.${id}`),
        icon: PANEL_ICONS[id],
    });

    const split = firstPaint ? panels.indexOf(firstPaint) : panels.length;

    const groups: ToolTabGroup[] = [
        {
            key: 'map',
            label: t('groups.map'),
            items: panels.slice(0, split).map(item),
        },
        {
            key: 'paint',
            label: t('groups.paint'),
            items: panels.slice(split).map(item),
        },
    ];

    return (
        <Tabs
            value={panel}
            onValueChange={(value) => onSelectPanel(value as EditorPanel)}
            className="min-w-0"
        >
            <MapToolTabs
                groups={groups}
                active={panel}
                ariaLabel={t('sidebar')}
                scrollRoot={useWorkbenchAside()}
                toolsLabel={t('toolsBar')}
            />
            {hex && (
                <p className="mt-2 text-xs text-hud-muted">{t('hexHint')}</p>
            )}
            <div className="my-3 rounded-lg border border-hud-rule bg-black/20 px-3 py-2">
                <h2 className="text-sm font-semibold text-hud-ink">
                    {t(`panels.${panel}`)}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-hud-ink/80">
                    {t(`panelDescription.${panel}`)}
                </p>
            </div>
            <TabsContent value="background">
                <UvttImportSection
                    error={uvtt.error}
                    warnings={uvtt.warnings}
                    onFile={uvtt.importFile}
                />
                <MapBackgroundSection editor={editor} />
            </TabsContent>
            <TabsContent value="cells">
                <MapCellToolsSection
                    editor={editor}
                    tools={art.editor.active ? ART_CELL_TOOLS : undefined}
                />
            </TabsContent>
            <TabsContent value="edges">
                <div className="space-y-2">
                    <Label className="text-xs">{t('edges')}</Label>
                    <ToolButtons
                        tools={EDGE_TOOLS}
                        tool={editor.state.tool}
                        onPick={editor.actions.setTool}
                    />
                    <DoorToolOptions editor={editor} />
                </div>
            </TabsContent>
            <TabsContent value="art">
                <ArtPanel
                    art={art.editor}
                    artSave={art.save}
                    generator={art.generator}
                    ids={art.ids}
                />
            </TabsContent>
            {!hex && (
                <TabsContent value="objects">
                    <TilePalettePanel workspace={workspace} />
                </TabsContent>
            )}
        </Tabs>
    );
}
