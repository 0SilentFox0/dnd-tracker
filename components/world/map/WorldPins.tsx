'use client';

import { MapPin } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { PinCluster } from '@/components/world/map/PinCluster';
import { sealStyle } from '@/components/world/map/seal-style';
import { MARKER_ICON } from '@/components/world/marker-icons';
import {
    PIN_CLUSTER_PX,
    PIN_CLUSTER_PX_COMPACT,
    WORLD_LABEL_ZOOM,
    WORLD_LABEL_ZOOM_COMPACT,
    WORLD_MAX_ZOOM,
} from '@/lib/constants/campaign/world';
import { type PinBind, usePinGesture } from '@/lib/hooks/world';
import { markerAnchor } from '@/lib/utils/world/geometry';
import { clusterZoom } from '@/lib/utils/world/pins/cluster';
import { groupPins } from '@/lib/utils/world/pins/pin-groups';
import { isMinorPin, pinHiddenAtZoom } from '@/lib/utils/world/pins/pin-tier';
import { shownZoneLabels, zoneLabelSize } from '@/lib/utils/world/zones/labels';
import type { MapPoint, WorldMarker } from '@/types/campaign/world';

const PIN_CLUSTER_PX_TOUCH = 44;

export interface PinHandlers {
    onMarkerClick?(id: string): void;
    onMarkerDoubleClick?(id: string): void;
    onMarkerDrag?(id: string, p: MapPoint): void;
    onClusterZoom?(center: MapPoint, zoom: number): void;
}

interface WorldPinsProps {
    markers: WorldMarker[];
    zoom: number;
    screen?: {
        box: { width: number; height: number };
        compact?: boolean;
        cluster?: boolean;
        touchTargets?: boolean;
    };
    labels?: { hoveredId?: string | null; fogless?: boolean };
    selectedId?: string | null;
    drag: {
        current: { id: string; point: MapPoint } | null;
        onMove(id: string, clientX: number, clientY: number): void;
        onEnd(id: string, clientX: number, clientY: number): void;
        onCancel(): void;
    };
    handlers: PinHandlers;
}

const placeAt = (spot: MapPoint, zoom: number) => ({
    left: `${spot.x * 100}%`,
    top: `${spot.y * 100}%`,
    transform: `translate(-50%, -50%) scale(${1 / zoom})`,
});

interface SpotProps {
    marker: WorldMarker;
    spot: MapPoint;
    zoom: number;
}

function ZoneLabel({ marker, spot, zoom }: SpotProps) {
    return (
        <span
            aria-label={marker.name}
            role="button"
            tabIndex={-1}
            className="atlas-zone-label"
            style={{
                ...placeAt(spot, zoom),
                fontSize: marker.polygon
                    ? zoneLabelSize(marker.polygon, zoom)
                    : undefined,
            }}
        >
            {marker.name}
        </span>
    );
}

function SinglePin({
    marker,
    spot,
    zoom,
    state,
    gesture,
    onDoubleClick,
}: SpotProps & {
    state: {
        selected: boolean;
        dragged: boolean;
        labelled: boolean;
        tour: boolean;
    };
    gesture: PinBind;
    onDoubleClick?(id: string): void;
}) {
    const Icon = (marker.icon && MARKER_ICON[marker.icon]) || MapPin;

    const minor = isMinorPin(marker);

    return (
        <HudButton
            type="button"
            aria-label={marker.name}
            data-tour={state.tour ? 'world.marker' : undefined}
            data-selected={state.selected}
            data-minor={minor}
            data-labels={state.labelled}
            data-dragging={state.dragged}
            style={{ ...placeAt(spot, zoom), touchAction: 'none' }}
            className="atlas-pin absolute"
            {...gesture}
            onDoubleClick={(e) => {
                e.stopPropagation();
                onDoubleClick?.(marker.id);
            }}
        >
            <span
                className="atlas-seal"
                style={marker.color ? sealStyle(marker.color) : undefined}
            >
                <Icon className={minor ? 'size-2.5' : 'size-4'} aria-hidden />
            </span>
            <span className="atlas-label">{marker.name}</span>
        </HudButton>
    );
}

export function WorldPins({
    markers,
    zoom,
    screen,
    labels,
    selectedId,
    drag,
    handlers,
}: WorldPinsProps) {
    const { current: dragging } = drag;

    const { bind } = usePinGesture<string>({
        draggable: !!handlers.onMarkerDrag,
        onClick: handlers.onMarkerClick,
        onDragMove: (id, e) => drag.onMove(id, e.clientX, e.clientY),
        onDragEnd: (id, e) => drag.onEnd(id, e.clientX, e.clientY),
        onCancel: drag.onCancel,
    });

    const isPinned = (m: WorldMarker) =>
        m.id === selectedId || m.id === dragging?.id;

    const spotOf = (m: WorldMarker) =>
        dragging?.id === m.id ? dragging.point : markerAnchor(m);

    const pins = markers.filter(
        (m) => m.kind !== 'zone' && !pinHiddenAtZoom(m, zoom, isPinned(m))
    );

    const compact = !!screen?.compact;

    const box = (screen?.cluster !== false && screen?.box) || null;

    const threshold = screen?.touchTargets
        ? PIN_CLUSTER_PX_TOUCH
        : compact
          ? PIN_CLUSTER_PX_COMPACT
          : PIN_CLUSTER_PX;

    const labelled =
        zoom >= (compact ? WORLD_LABEL_ZOOM_COMPACT : WORLD_LABEL_ZOOM);

    const { clusters, clustered } = groupPins(
        pins.filter((m) => !isPinned(m)),
        { zoom, box, threshold }
    );

    const firstSingle = pins.find((m) => !clustered.has(m.id));

    const zoneLabels = shownZoneLabels(markers, {
        zoom,
        compact,
        fogless: !!labels?.fogless,
        hoveredId: labels?.hoveredId,
        pins: pins.filter((m) => !isMinorPin(m)),
        spotOf,
    });

    const clusterActions = {
        onZoom: (center: MapPoint, next: number) =>
            handlers.onClusterZoom?.(center, next),
        onPick: (id: string) => handlers.onMarkerClick?.(id),
    };

    return (
        <>
            {markers.map((m) => {
                if (m.kind === 'zone')
                    return zoneLabels.has(m.id) ? (
                        <ZoneLabel
                            key={m.id}
                            marker={m}
                            spot={spotOf(m)}
                            zoom={zoom}
                        />
                    ) : null;

                if (pinHiddenAtZoom(m, zoom, isPinned(m))) return null;

                const cluster = clusters.get(m.id);

                if (cluster)
                    return (
                        <PinCluster
                            key={m.id}
                            cluster={cluster}
                            zoom={zoom}
                            nextZoom={
                                box &&
                                clusterZoom(cluster.items.map(markerAnchor), {
                                    zoom,
                                    box,
                                    threshold,
                                    maxZoom: WORLD_MAX_ZOOM,
                                })
                            }
                            actions={clusterActions}
                        />
                    );

                if (clustered.has(m.id)) return null;

                return (
                    <SinglePin
                        key={m.id}
                        marker={m}
                        spot={spotOf(m)}
                        zoom={zoom}
                        state={{
                            selected: m.id === selectedId,
                            dragged: m.id === dragging?.id,
                            labelled,
                            tour: m.id === firstSingle?.id,
                        }}
                        gesture={bind(m.id)}
                        onDoubleClick={handlers.onMarkerDoubleClick}
                    />
                );
            })}
        </>
    );
}
