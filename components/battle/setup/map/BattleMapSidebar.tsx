'use client';

import { type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    DoorOpen,
    Grid2X2,
    Image as ImageIcon,
    type LucideIcon,
    Maximize,
    Palette,
    Shapes,
    Square,
} from 'lucide-react';

import { EdgesSection } from './sections/EdgesSection';
import { GridSizeSection } from './sections/GridSizeSection';
import { MarginsSection } from './sections/MarginsSection';
import { ModeSection } from './sections/ModeSection';
import { MapBackgroundImage } from './shared/MapBackgroundImage';
import { MapBiomeField } from './shared/MapBiomeField';
import { MapCellToolsSection } from './shared/MapCellToolsSection';
import { MapToolTabs, type ToolTabGroup } from './shared/MapToolTabs';

import { LookSection } from '@/components/battle/map/look/LookSection';
import { MapMotionPanel } from '@/components/battle/map/panels/MapMotionPanel';
import { useWorkbenchAside } from '@/components/maps/editor/workbench-aside';
import { Disclosure } from '@/components/ui/disclosure';
import { Tabs } from '@/components/ui/tabs';
import type { BattleMapEditor, BattleMapSections } from '@/lib/hooks/battles';
import type { BattleMapSection } from '@/lib/utils/battle/grid/map-sections';

const GROUPS: {
    key: 'map' | 'draw' | 'environment';
    sections: BattleMapSection[];
}[] = [
    { key: 'map', sections: ['grid', 'background', 'margins', 'mode'] },
    { key: 'draw', sections: ['cells', 'edges'] },
    { key: 'environment', sections: ['look'] },
];

const ICONS: Record<BattleMapSection, LucideIcon> = {
    grid: Grid2X2,
    background: ImageIcon,
    margins: Maximize,
    cells: Square,
    edges: DoorOpen,
    look: Palette,
    mode: Shapes,
};

function LookBody({ editor }: { editor: BattleMapEditor }) {
    const t = useTranslations('battleSetup.map');

    const { motionTool } = editor;

    return (
        <div className="space-y-4">
            {!editor.state.mode && (
                <>
                    <MapBiomeField
                        value={editor.state.map.biome}
                        onChange={editor.actions.setBiome}
                    />
                    <LookSection tool={editor.look} />
                </>
            )}
            {motionTool && (
                <Disclosure
                    summary={t('lookMotion')}
                    defaultOpen={!!editor.state.map.motion}
                >
                    <MapMotionPanel tool={motionTool} surface="panel" />
                </Disclosure>
            )}
        </div>
    );
}

function SectionBody({
    editor,
    section,
}: {
    editor: BattleMapEditor;
    section: BattleMapSection;
}) {
    switch (section) {
        case 'grid':
            return <GridSizeSection editor={editor} />;
        case 'background':
            return <MapBackgroundImage editor={editor} />;
        case 'margins':
            return <MarginsSection editor={editor} />;
        case 'cells':
            return <MapCellToolsSection editor={editor} />;
        case 'edges':
            return <EdgesSection editor={editor} />;
        case 'look':
            return <LookBody editor={editor} />;
        case 'mode':
            return <ModeSection editor={editor} />;
    }
}

export function BattleMapSidebar({
    editor,
    sections,
    uvtt,
}: {
    editor: BattleMapEditor;
    sections: BattleMapSections;
    uvtt: ReactNode;
}) {
    const t = useTranslations('battleSetup.map');

    const { list, active, select } = sections;

    const stateOf = (id: BattleMapSection) => list.find((s) => s.id === id);

    const current = stateOf(active);

    const asideRef = useWorkbenchAside();

    const groups: ToolTabGroup[] = GROUPS.map(({ key, sections: ids }) => ({
        key,
        label: t(`groups.${key}`),
        items: ids
            .filter((id) => stateOf(id)?.status !== 'hidden')
            .map((id) => ({
                id,
                label: t(`panels.${id}`),
                icon: ICONS[id],
                disabled: stateOf(id)?.status === 'disabled',
            })),
    }));

    return (
        <Tabs
            value={active}
            onValueChange={(v) => select(v as BattleMapSection)}
            className="min-w-0"
        >
            <MapToolTabs
                groups={groups}
                active={active}
                ariaLabel={t('sidebar')}
                scrollRoot={asideRef}
                toolsLabel={t('toolsBar')}
            />
            <div className="ds-inset my-3 rounded-lg px-3 py-2">
                <h2 className="text-sm font-semibold text-hud-ink">
                    {t(`panels.${active}`)}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-hud-ink/80">
                    {t(
                        `panelDescription.${active === 'look' && editor.state.mode ? 'lookMotion' : active}`
                    )}
                </p>
            </div>
            {uvtt}
            {current?.status === 'disabled' && current.reason ? (
                <p className="text-sm text-hud-muted">{t(current.reason)}</p>
            ) : (
                <SectionBody editor={editor} section={active} />
            )}
        </Tabs>
    );
}
