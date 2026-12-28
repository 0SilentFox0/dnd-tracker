'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ArrowUpLeft, ArrowUpRight, Diamond, Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { MARKER_ICON } from '@/components/world/marker-icons';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import type { WorldMapSummary, WorldMarker } from '@/types/campaign/world';

export interface JourneyActions {
    pickMarker(id: string): void;
    openMap(id: string): void;
    /** Only for the DM: opens the place where the banner of the location is set. */
    addPicture?(markerId: string): void;
}

function ParentRow({
    parent,
    onOpen,
}: {
    parent: WorldMapSummary;
    onOpen(id: string): void;
}) {
    const t = useTranslations('world.journey');

    return (
        <div className="world-journey-result world-journey-parent">
            <HudButton
                className="world-journey-place"
                onClick={() => onOpen(parent.id)}
            >
                <span className="world-journey-glyph">
                    <ArrowUpLeft aria-hidden className="size-4" />
                </span>
                <span className="min-w-0">
                    <span className="world-journey-parent-badge">
                        {t('parentMap')}
                    </span>
                    <span className="block font-semibold break-words">
                        {parent.name}
                    </span>
                </span>
            </HudButton>
        </div>
    );
}

function PlaceRow({
    marker,
    child,
    current,
    actions,
}: {
    marker: WorldMarker;
    child?: WorldMapSummary;
    current: boolean;
    actions: JourneyActions;
}) {
    const t = useTranslations('world');

    const Icon = (marker.icon && MARKER_ICON[marker.icon]) || Diamond;

    const picture = marker.bannerUrl ?? child?.imageUrl;

    const { addPicture } = actions;

    const addable = !picture && addPicture;

    return (
        <div
            className="world-journey-result"
            data-current={current || undefined}
        >
            {addable && (
                <HudButton
                    className="world-journey-thumb world-journey-add"
                    aria-label={`${t('journey.addPicture')}: ${marker.name}`}
                    title={t('journey.addPicture')}
                    onClick={() => addable(marker.id)}
                >
                    <Icon aria-hidden />
                    <span aria-hidden className="world-journey-plus">
                        <Plus />
                    </span>
                </HudButton>
            )}
            <HudButton
                className="world-journey-place"
                aria-current={current || undefined}
                onClick={() => actions.pickMarker(marker.id)}
            >
                {!addable && (
                    <span aria-hidden className="world-journey-thumb">
                        {picture ? (
                            <Image
                                src={toMediaUrl(picture)}
                                alt=""
                                fill
                                sizes="112px"
                                draggable={false}
                                className="object-cover"
                            />
                        ) : (
                            <Icon />
                        )}
                    </span>
                )}
                <span className="min-w-0">
                    <span className="block font-semibold break-words">
                        {marker.name}
                    </span>
                    {child && (
                        <span className="block text-sm break-words text-hud-muted">
                            {child.name}
                        </span>
                    )}
                </span>
            </HudButton>
            {child && (
                <HudButton
                    className="world-journey-icon world-journey-enter"
                    aria-label={`${t('bubble.openMap')}: ${child.name}`}
                    title={child.name}
                    onClick={() => actions.openMap(child.id)}
                >
                    <ArrowUpRight aria-hidden className="size-4" />
                </HudButton>
            )}
        </div>
    );
}

export function JourneyPlaces({
    markers,
    maps,
    parent,
    selectedId,
    actions,
}: {
    markers: WorldMarker[];
    maps: WorldMapSummary[];
    parent?: WorldMapSummary;
    selectedId?: string | null;
    actions: JourneyActions;
}) {
    const t = useTranslations('world.journey');

    const knownMaps = new Map(maps.map((map) => [map.id, map]));

    return (
        <div className="world-journey-rows">
            {parent && <ParentRow parent={parent} onOpen={actions.openMap} />}
            {markers.map((marker) => (
                <PlaceRow
                    key={marker.id}
                    marker={marker}
                    child={
                        marker.childMapId
                            ? knownMaps.get(marker.childMapId)
                            : undefined
                    }
                    current={marker.id === selectedId}
                    actions={actions}
                />
            ))}
            {markers.length === 0 && (
                <p className="world-journey-empty text-sm text-hud-muted">
                    {t('empty')}
                </p>
            )}
        </div>
    );
}
