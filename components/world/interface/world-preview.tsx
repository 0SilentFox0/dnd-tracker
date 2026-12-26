'use client';

import { useTranslations } from 'next-intl';

import { WORLD_SCREEN } from './screen';

import '@/components/world/world-atlas.css';
import '@/components/world/world-atlas-tools.css';
import '@/components/world/hud/world-hud-grid.css';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';
import { ZoomControls } from '@/components/world/map/view/ZoomControls';
import { JourneyPlaces } from '@/components/world/nav/JourneyPlaces';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import { WorldMapLegend } from '@/components/world/nav/WorldJourneyHud';
import type { HudSize, HudZone } from '@/lib/utils/common/hud-layout';
import type { WorldMapSummary, WorldMarker } from '@/types/campaign/world';
import type { WorldBlockId } from '@/types/campaign/world-interface';

const noop = () => {};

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

    const Icon = WORLD_SCREEN.icons[id];

    return (
        <div className="flex size-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-hud-rule bg-hud-panel text-hud-muted">
            <Icon className="size-7" aria-hidden />
            <span className="max-w-full truncate px-1 text-lg">{t(id)}</span>
        </div>
    );
}

function Content({ id }: { id: WorldBlockId }) {
    const t = useTranslations('worldInterface.preview');

    const maps: WorldMapSummary[] = [
        mapOf('world', t('map'), null),
        mapOf('region', t('region'), 'world'),
    ];

    switch (id) {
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
}: {
    id: WorldBlockId;
    zone: HudZone;
    size: HudSize;
}) {
    return (
        <div data-hud-grid="" data-preview={id} inert>
            <HudSlot id={id} zone={zone} px={{ x: 0, y: 0, ...size }}>
                <Content id={id} />
            </HudSlot>
        </div>
    );
}
