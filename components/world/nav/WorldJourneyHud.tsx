'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Compass, Map as MapIcon, MapPin, Search } from 'lucide-react';

import '@/components/hud/tool/hud-tool.css';
import { HudButton } from '@/components/hud';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    type JourneyActions,
    JourneyPlaces,
} from '@/components/world/nav/JourneyPlaces';
import { PlaceSearchBar } from '@/components/world/nav/PlaceSearchBar';
import { OrnatePanel } from '@/components/world/OrnatePanel';
import { NO_LAYER_KEY } from '@/lib/constants/world';
import type { WorldMapSummary, WorldMarker } from '@/types/world';

function JourneyHeader({
    placesOpen,
    onTree,
    onSearch,
    onPlaces,
    children,
}: {
    placesOpen: boolean;
    onTree(): void;
    onSearch(): void;
    onPlaces(): void;
    children?: ReactNode;
}) {
    const t = useTranslations('world');

    return (
        <div className="world-journey-header">
            <span aria-hidden className="world-journey-emblem">
                <Compass className="size-6" />
            </span>
            <h2 className="world-journey-heading">{t('journey.title')}</h2>
            <div className="world-journey-sections hud-tool-col-h">
                <HudButton
                    className="world-journey-icon"
                    aria-label={t('tree.toggle')}
                    title={t('tree.toggle')}
                    onClick={onTree}
                >
                    <MapIcon aria-hidden className="size-4" />
                </HudButton>
                <HudButton
                    className="world-journey-icon"
                    aria-label={t('search.label')}
                    title={t('search.label')}
                    onClick={onSearch}
                >
                    <Search aria-hidden className="size-4" />
                </HudButton>
                <HudButton
                    className="world-journey-icon world-journey-mobile-places"
                    aria-label={t('journey.title')}
                    title={t('journey.title')}
                    aria-haspopup="dialog"
                    aria-expanded={placesOpen}
                    onClick={onPlaces}
                >
                    <MapPin aria-hidden className="size-4" />
                </HudButton>
                {children}
            </div>
        </div>
    );
}

export function WorldJourneyHud({
    places,
    actions,
    sections,
}: {
    places: {
        markers: WorldMarker[];
        maps: WorldMapSummary[];
        hidden: ReadonlySet<string>;
        selectedId?: string | null;
        parent?: WorldMapSummary;
    };
    actions: JourneyActions & { openTree(): void };
    sections?: ReactNode;
}) {
    const t = useTranslations('world');

    const [searchOpen, setSearchOpen] = useState(false);

    const [placesOpen, setPlacesOpen] = useState(false);

    const markers = places.markers.filter(
        (marker) => !places.hidden.has(marker.layerId ?? NO_LAYER_KEY)
    );

    const pickMarker = (id: string) => {
        setPlacesOpen(false);
        actions.pickMarker(id);
    };

    const openMap = (id: string) => {
        setPlacesOpen(false);
        actions.openMap(id);
    };

    const { addPicture } = actions;

    const rows = (
        <JourneyPlaces
            markers={markers}
            maps={places.maps}
            parent={places.parent}
            selectedId={places.selectedId}
            actions={{
                pickMarker,
                openMap,
                addPicture:
                    addPicture &&
                    ((id) => {
                        setPlacesOpen(false);
                        addPicture(id);
                    }),
            }}
        />
    );

    return (
        <OrnatePanel
            as="nav"
            data-tour="world.places"
            className="world-journey"
            aria-label={t('journey.title')}
        >
            <JourneyHeader
                placesOpen={placesOpen}
                onTree={actions.openTree}
                onSearch={() => setSearchOpen(true)}
                onPlaces={() => setPlacesOpen(true)}
            >
                {sections}
            </JourneyHeader>
            <div className="world-journey-inline">{rows}</div>
            <Presence show={placesOpen}>
                {(open) => (
                    <ResponsiveDialog
                        hud
                        open={open}
                        onOpenChange={setPlacesOpen}
                        title={t('journey.title')}
                    >
                        <div className="world-journey-sheet">
                            {rows}
                            {markers.length === 0 && (
                                <HudButton
                                    className="world-journey-place"
                                    onClick={() => {
                                        setPlacesOpen(false);
                                        actions.openTree();
                                    }}
                                >
                                    <MapIcon aria-hidden className="size-4" />
                                    {t('tree.toggle')}
                                </HudButton>
                            )}
                        </div>
                    </ResponsiveDialog>
                )}
            </Presence>
            <Presence show={searchOpen}>
                {(open) => (
                    <ResponsiveDialog
                        hud
                        open={open}
                        onOpenChange={setSearchOpen}
                        title={t('search.label')}
                    >
                        <div className="world-journey-search">
                            <PlaceSearchBar
                                markers={markers}
                                onPick={(id) => {
                                    setSearchOpen(false);
                                    actions.pickMarker(id);
                                }}
                            />
                        </div>
                    </ResponsiveDialog>
                )}
            </Presence>
        </OrnatePanel>
    );
}

export function WorldSceneHeading({ children }: { children: ReactNode }) {
    const t = useTranslations('world');

    return (
        <div className="world-scene-heading world-glass">
            <h1 className="sr-only">{t('title')}</h1>
            {children}
        </div>
    );
}

export function WorldMapLegend({ fog }: { fog: boolean }) {
    const t = useTranslations('world.journey');

    return (
        <ul className="world-map-legend world-glass" aria-label={t('legend')}>
            <li>
                <span
                    aria-hidden
                    className="world-map-symbol world-map-symbol-party"
                />
                {t('party')}
            </li>
            <li>
                <span aria-hidden className="world-map-symbol" />
                {t('known')}
            </li>
            {fog && (
                <li>
                    <span
                        aria-hidden
                        className="world-map-symbol world-map-symbol-fog"
                    />
                    {t('unexplored')}
                </li>
            )}
        </ul>
    );
}
