'use client';

import { type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    Crosshair,
    DoorOpen,
    Grid2X2,
    Image as ImageIcon,
    type LucideIcon,
    Maximize,
    Palette,
    Shapes,
    Square,
    Waves,
} from 'lucide-react';

import { EdgesSection } from './sections/EdgesSection';
import { GridSizeSection } from './sections/GridSizeSection';
import { MarginsSection } from './sections/MarginsSection';
import { ModeSection } from './sections/ModeSection';
import { MapBackgroundImage } from './shared/MapBackgroundImage';
import { MapCellToolsSection } from './shared/MapCellToolsSection';
import { MapGridAlignment } from './shared/MapGridAlignment';
import { MapToolTabs, type ToolTabGroup } from './shared/MapToolTabs';

import { LookSection } from '@/components/battle/map/look/LookSection';
import { MapMotionPanel } from '@/components/battle/map/panels/MapMotionPanel';
import { useWorkbenchAside } from '@/components/maps/editor/workbench-aside';
import { Tabs } from '@/components/ui/tabs';
import type { BattleMapEditor, BattleMapSections } from '@/lib/hooks/battles';
import type { BattleMapSection } from '@/lib/utils/battle/grid/map-sections';

const GROUPS: {
    key: 'map' | 'draw' | 'special';
    sections: BattleMapSection[];
}[] = [
    {
        key: 'map',
        sections: ['grid', 'calibration', 'background', 'margins'],
    },
    { key: 'draw', sections: ['cells', 'edges'] },
    { key: 'special', sections: ['look', 'mode', 'motion'] },
];

const ICONS: Record<BattleMapSection, LucideIcon> = {
    grid: Grid2X2,
    calibration: Crosshair,
    background: ImageIcon,
    margins: Maximize,
    cells: Square,
    edges: DoorOpen,
    look: Palette,
    mode: Shapes,
    motion: Waves,
};

function SectionBody({
    editor,
    section,
    uvtt,
}: {
    editor: BattleMapEditor;
    section: BattleMapSection;
    uvtt: ReactNode;
}) {
    switch (section) {
        case 'grid':
            return <GridSizeSection editor={editor} />;
        case 'calibration':
            return <MapGridAlignment editor={editor} />;
        case 'background':
            return (
                <div className="space-y-3">
                    {uvtt}
                    <MapBackgroundImage editor={editor} />
                </div>
            );
        case 'margins':
            return <MarginsSection editor={editor} />;
        case 'cells':
            return <MapCellToolsSection editor={editor} />;
        case 'edges':
            return <EdgesSection editor={editor} />;
        case 'look':
            return <LookSection tool={editor.look} />;
        case 'mode':
            return <ModeSection editor={editor} />;
        case 'motion':
            return editor.motionTool ? (
                <MapMotionPanel tool={editor.motionTool} />
            ) : null;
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
                    {t(`panelDescription.${active}`)}
                </p>
            </div>
            {current?.status === 'disabled' && current.reason ? (
                <p className="text-sm text-hud-muted">{t(current.reason)}</p>
            ) : (
                <SectionBody editor={editor} section={active} uvtt={uvtt} />
            )}
        </Tabs>
    );
}
