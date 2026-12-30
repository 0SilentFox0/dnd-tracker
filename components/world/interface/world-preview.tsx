'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen, MapPin, X } from 'lucide-react';

import { WORLD_SCREEN } from './screen';

import '@/components/world/world-atlas.css';
import '@/components/world/world-atlas-tools.css';
import '@/components/world/world-atlas-panels.css';
import '@/components/world/hud/world-hud-grid.css';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';
import { HudButton } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import { BlockFrame } from '@/components/interface-editor/stage/BlockFrame';
import { CallSample } from '@/components/interface-editor/stage/CallSample';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { WorldPanelHeader } from '@/components/world/editor/panels/WorldPanelHeader';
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
import { OrnatePanel } from '@/components/world/OrnatePanel';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import {
    baseOf,
    type HudSize,
    type HudViewer,
    type HudZone,
} from '@/lib/utils/common/hud-layout';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { WorldMapSummary, WorldMarker } from '@/types/campaign/world';
import type {
    WorldBlockId,
    WorldBlockKey,
} from '@/types/campaign/world-interface';

const noop = () => {};

const OPEN = { open: true, set: noop };

const IDLE = { active: false, toggle: noop };

const DRAWING: Parameters<typeof WorldToolbar>[0]['drawing'] = {
    tool: 'select',
    setTool: noop,
    pinned: { value: false },
    draft: [],
    undoVertex: noop,
};

// the toolbar reads only these
const TOOLBAR_READS: Partial<WorldEditorCtx> = {
    detail: null,
    maps: [],
    openMap: noop,
};

const TOOLBAR_CONTEXT = TOOLBAR_READS as WorldEditorCtx;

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

/** The place panel with a sample place; the real one needs a map and saves as you type */
function WorkPanel({ viewer }: { viewer: HudViewer }) {
    const t = useTranslations('worldInterface.preview');

    const tw = useTranslations('world');

    const name = t('places.harbor');

    return (
        <OrnatePanel
            as="aside"
            className="world-game-side-panel world-game-details"
        >
            <HudButton
                className="world-ornate-close flex size-10 items-center justify-center"
                aria-label={tw('editor.closePanel')}
            >
                <X aria-hidden className="size-5" />
            </HudButton>
            <div className="world-ornate-scroll">
                <div className="world-settings">
                    <WorldPanelHeader
                        badge={
                            <MapPin
                                className="size-6 text-[var(--palette-primary-foreground)]"
                                aria-hidden
                            />
                        }
                        title={name}
                        subtitle={tw('editor.markerSubtitle', {
                            shape: tw('shape.point'),
                            map: t('region'),
                        })}
                    />
                    <HudSection title={tw('editor.basic')}>
                        <div className="space-y-4">
                            <LabeledInput
                                label={tw('name')}
                                value={name}
                                readOnly
                            />
                            <Label
                                variant="plain"
                                className="block space-y-1.5 text-base"
                            >
                                {tw('editor.description')}
                                <Textarea value={t('placeAbout')} readOnly />
                            </Label>
                            {viewer === 'dm' && (
                                <Label
                                    variant="plain"
                                    className="flex min-h-11 items-center justify-between gap-3 text-base"
                                >
                                    {tw('editor.knownLocation')}
                                    <Switch size="lg" checked />
                                </Label>
                            )}
                        </div>
                    </HudSection>
                    {viewer === 'dm' && (
                        <HudSection title={tw('editor.forDm')}>
                            <Label
                                variant="plain"
                                className="block space-y-1.5 text-base"
                            >
                                {tw('editor.dmNote')}
                                <Textarea value="" readOnly />
                            </Label>
                        </HudSection>
                    )}
                </div>
            </div>
        </OrnatePanel>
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
        case 'work':
            return <WorkPanel viewer={viewer} />;
        case 'filters':
            return <WorldFilterLegend>{null}</WorldFilterLegend>;
        case 'call':
            return <CallSample />;
        default:
            return <Frame id={id} />;
    }
}

function WorldBlockPreviewBase({
    id: key,
    zone,
    size,
    look,
    viewer,
}: {
    id: WorldBlockKey;
    zone: HudZone;
    size: HudSize;
    look: Parameters<typeof HudSlot>[0]['look'];
    viewer: HudViewer;
}) {
    return (
        <div data-hud-grid="" data-preview={key} inert>
            <HudSlot
                id={key}
                zone={zone}
                px={{ x: 0, y: 0, ...size }}
                look={look}
            >
                <Content id={baseOf<WorldBlockId>(key)} viewer={viewer} />
            </HudSlot>
        </div>
    );
}

/** Props are plain data: skipped while a drag re-renders the editor */
export const WorldBlockPreview = memo(WorldBlockPreviewBase, jsonEqual);
