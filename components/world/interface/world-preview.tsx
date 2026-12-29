'use client';

import { useTranslations } from 'next-intl';

import { WORLD_SCREEN } from './screen';

import '@/components/world/world-atlas.css';
import '@/components/world/world-atlas-tools.css';
import '@/components/world/hud/world-hud-grid.css';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';
import { BlockFrame } from '@/components/interface-editor/stage/BlockFrame';
import { ViewControlsStrip } from '@/components/world/editor/ViewControlsStrip';
import { WorldEditorContext } from '@/components/world/editor/WorldEditorContext';
import { WorldToolbar } from '@/components/world/editor/WorldToolbar';
import { ZoomControls } from '@/components/world/map/view/ZoomControls';
import { JourneyPlaces } from '@/components/world/nav/JourneyPlaces';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import { WorldMapLegend } from '@/components/world/nav/WorldJourneyHud';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import type { HudSize, HudZone } from '@/lib/utils/common/hud-layout';
import type { WorldMapSummary, WorldMarker } from '@/types/campaign/world';
import type { WorldBlockId } from '@/types/campaign/world-interface';

const noop = () => {};

const OPEN = { open: true, set: noop };

const IDLE = { active: false, toggle: noop };

const DRAWING = {
    tool: 'select' as const,
    setTool: noop,
    pinned: { value: false, set: noop },
    draft: [],
    undoVertex: noop,
} as unknown as Parameters<typeof WorldToolbar>[0]['drawing'];

// the toolbar reads only these
const TOOLBAR_CONTEXT = {
    detail: null,
    maps: [],
    openMap: noop,
} as unknown as WorldEditorCtx;

const mapOf = (id: string, name: string, parentMapId: string | null) => ({
    id,
    name,
    parentMarkerId: null,
    parentMapId,
    imageUrl: '',
    width: 1,
    height: 1,
});

/** No banner and no child map: the rows draw icons, nothing is fetched */
const markerOf = (id: string, name: string): WorldMarker => ({
    id,
    mapId: 'region',
    kind: 'point',
    x: 0,
    y: 0,
    polygon: null,
    name,
    icon: null,
    color: null,
    dmNote: null,
    description: null,
    alwaysVisible: true,
    sortOrder: 0,
    childMapId: null,
    layerId: null,
    labelMode: null,
    fillOpacity: null,
});

function Frame({ id }: { id: WorldBlockId }) {
    const t = useTranslations('worldInterface.blocks');

    return <BlockFrame icon={WORLD_SCREEN.icons[id]} name={t(id)} />;
}

function Content({ id }: { id: WorldBlockId }) {
    const t = useTranslations('worldInterface.preview');

    const maps: WorldMapSummary[] = [
        mapOf('world', t('map'), null),
        mapOf('region', t('region'), 'world'),
    ];

    switch (id) {
        case 'view':
            return (
                <ViewControlsStrip
                    layout={OPEN}
                    mode={{ value: 'build', set: noop }}
                    tree={IDLE}
                    layers={IDLE}
                    eyes={{ heroes: [], value: null, change: noop }}
                />
            );
        case 'tools':
            return (
                <WorldEditorContext value={TOOLBAR_CONTEXT}>
                    <WorldToolbar
                        drawing={DRAWING}
                        snap={{ enabled: true, setEnabled: noop }}
                        layout={OPEN}
                        onSettings={noop}
                    />
                </WorldEditorContext>
            );
        case 'crumbs':
            return (
                <div className="world-glass rounded-xl px-3 py-1">
                    <WorldCrumbs maps={maps} mapId="region" onOpen={noop} />
                </div>
            );
        case 'legend':
            return <WorldMapLegend fog />;
        case 'zoom':
            return (
                <ZoomControls
                    zoom={{ value: 1, min: 1 }}
                    actions={{ zoomBy: noop, reset: noop }}
                    cover={false}
                />
            );
        case 'places':
            return (
                <div className="ds-panel size-full overflow-hidden p-2">
                    <JourneyPlaces
                        markers={(['harbor', 'tower', 'forest'] as const).map(
                            (key) => markerOf(key, t(`places.${key}`))
                        )}
                        maps={maps}
                        actions={{ pickMarker: noop, openMap: noop }}
                    />
                </div>
            );
        default:
            return <Frame id={id} />;
    }
}

export function WorldBlockPreview({
    id,
    zone,
    size,
    look,
}: {
    id: WorldBlockId;
    zone: HudZone;
    size: HudSize;
    look: Parameters<typeof HudSlot>[0]['look'];
}) {
    return (
        <div data-hud-grid="" data-preview={id} inert>
            <HudSlot
                id={id}
                zone={zone}
                px={{ x: 0, y: 0, ...size }}
                look={look}
            >
                <Content id={id} />
            </HudSlot>
        </div>
    );
}
