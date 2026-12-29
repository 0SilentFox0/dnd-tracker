'use client';

import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { WORLD_SCREEN } from './screen';

import '@/components/world/world-atlas.css';
import '@/components/world/world-atlas-tools.css';
import '@/components/world/hud/world-hud-grid.css';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';
import { HudButton } from '@/components/hud';
import { BlockFrame } from '@/components/interface-editor/stage/BlockFrame';
import { CallSample } from '@/components/interface-editor/stage/CallSample';
import { ViewControlsStrip } from '@/components/world/editor/ViewControlsStrip';
import { WorldEditorContext } from '@/components/world/editor/WorldEditorContext';
import { WorldToolbar } from '@/components/world/editor/WorldToolbar';
import { ZoomControls } from '@/components/world/map/view/ZoomControls';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import { WorldFilterLegend } from '@/components/world/nav/WorldFilterLegend';
import {
    WorldJourneyHud,
    WorldMapLegend,
} from '@/components/world/nav/WorldJourneyHud';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import type {
    HudSize,
    HudViewer,
    HudZone,
} from '@/lib/utils/common/hud-layout';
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

const mapOf = (
    id: string,
    name: string,
    parentMapId: string | null,
    imageUrl = ''
) => ({
    id,
    name,
    parentMarkerId: null,
    parentMapId,
    imageUrl,
    width: 1,
    height: 1,
});

/** A picture the app ships, so a sample row fetches nothing of the campaign */
const PICTURE = '/bg/citadel-960.webp';

/** Rows of every kind: with a map inside, with a banner, bare */
const PLACES = [
    { key: 'harbor', child: true },
    { key: 'tower', child: true },
    { key: 'grove', child: true },
    { key: 'forest' },
    { key: 'marsh' },
    { key: 'ridge' },
    { key: 'crossing', banner: true },
    { key: 'ruins', banner: true },
] as const;

const markerOf = (
    id: string,
    name: string,
    extra: Partial<WorldMarker>
): WorldMarker => ({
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
    ...extra,
});

function Places({ viewer }: { viewer: HudViewer }) {
    const t = useTranslations('worldInterface.preview');

    const tj = useTranslations('world.play');

    const markers = PLACES.map((place) =>
        markerOf(place.key, t(`places.${place.key}`), {
            childMapId: 'child' in place ? `in-${place.key}` : null,
            bannerUrl: 'banner' in place ? PICTURE : undefined,
        })
    );

    const maps = markers.flatMap((m) =>
        m.childMapId
            ? [mapOf(m.childMapId, m.name, 'region', PICTURE)]
            : []
    );

    return (
        <WorldJourneyHud
            places={{ markers, maps, hidden: new Set() }}
            actions={{
                pickMarker: noop,
                openMap: noop,
                openTree: noop,
                addPicture: viewer === 'dm' ? noop : undefined,
            }}
            sections={
                viewer === 'player' && (
                    <HudButton
                        className="world-journey-icon"
                        aria-label={tj('journal')}
                    >
                        <BookOpen aria-hidden className="size-4 shrink-0" />
                    </HudButton>
                )
            }
        />
    );
}

function Frame({ id }: { id: WorldBlockId }) {
    const t = useTranslations('worldInterface.blocks');

    return <BlockFrame icon={WORLD_SCREEN.icons[id]} name={t(id)} />;
}

function Content({ id, viewer }: { id: WorldBlockId; viewer: HudViewer }) {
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
                        filters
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
                    fullscreen={{ full: false, toggle: noop }}
                />
            );
        case 'places':
            return <Places viewer={viewer} />;
        case 'filters':
            return <WorldFilterLegend>{null}</WorldFilterLegend>;
        case 'call':
            return <CallSample />;
        default:
            return <Frame id={id} />;
    }
}

export function WorldBlockPreview({
    id,
    zone,
    size,
    look,
    viewer,
}: {
    id: WorldBlockId;
    zone: HudZone;
    size: HudSize;
    look: Parameters<typeof HudSlot>[0]['look'];
    viewer: HudViewer;
}) {
    return (
        <div data-hud-grid="" data-preview={id} inert>
            <HudSlot
                id={id}
                zone={zone}
                px={{ x: 0, y: 0, ...size }}
                look={look}
            >
                <Content id={id} viewer={viewer} />
            </HudSlot>
        </div>
    );
}
