'use client';

import {
    type FocusEvent,
    type KeyboardEvent,
    type PointerEvent,
    useRef,
    useState,
} from 'react';

import type { WorldMapGeometry } from './useWorldMapGeometry';

import type { WorldTool } from '@/lib/hooks/world/useMapDrawing';
import type { MapPoint, Polygon } from '@/types/campaign/world';

const KEY_PAN = {
    ArrowLeft: [56, 0],
    ArrowRight: [-56, 0],
    ArrowUp: [0, 56],
    ArrowDown: [0, -56],
} as const;

export interface HintPointer {
    x: number;
    y: number;
    width: number;
    height: number;
}

export const zoneIdAt = (target: EventTarget | null, tool: WorldTool) =>
    (tool === 'select' || tool === 'move') && target instanceof Element
        ? target.closest<SVGElement>('[data-zone-id]')?.dataset.zoneId
        : undefined;

interface Options {
    geometry: WorldMapGeometry;
    tool: WorldTool;
    draft?: MapPoint[];
    mode?: 'party' | 'own';
    hasHint: boolean;
    handlers: {
        onMapClick?(p: MapPoint): void;
        onMapDoubleClick?(p: MapPoint): void;
        onMarkerClick?(id: string): void;
        onMarkerDoubleClick?(id: string): void;
        onMarkerDrag?(id: string, p: MapPoint): void;
    };
}

export function useWorldMapGestures({
    geometry,
    tool,
    draft,
    mode,
    hasHint,
    handlers,
}: Options) {
    const { viewport, pointAt, insideMapAt, snappedAt } = geometry;

    const { zoom, bind, wasDragged, panBy, focusOn } = viewport;

    const [dragging, setDragging] = useState<{
        id: string;
        point: MapPoint;
    } | null>(null);

    const [preview, setPreview] = useState<{
        id: string;
        polygon: Polygon;
    } | null>(null);

    const [hoveredZone, setHoveredZone] = useState<string | null>(null);

    const [pointer, setPointer] = useState<HintPointer | null>(null);

    const [cursor, setCursor] = useState<MapPoint | null>(null);

    const pinGesture = useRef(false);

    const mapPointAt = (
        e:
            | PointerEvent<HTMLElement>
            | { clientX: number; clientY: number; altKey: boolean }
    ) =>
        tool === 'zone'
            ? snappedAt(e.clientX, e.clientY, e.altKey)
            : pointAt(e.clientX, e.clientY);

    const root = {
        onFocusCapture: (e: FocusEvent<HTMLElement>) => {
            if (
                !mode ||
                !(e.target instanceof HTMLElement) ||
                !e.target.matches(
                    '.atlas-pin:focus-visible, .atlas-hero:focus-visible'
                )
            )
                return;

            const marker = e.target.getBoundingClientRect();

            const stage = e.currentTarget.getBoundingClientRect();

            if (
                marker.left >= stage.left &&
                marker.right <= stage.right &&
                marker.top >= stage.top &&
                marker.bottom <= stage.bottom
            )
                return;

            const point = pointAt(
                marker.left + marker.width / 2,
                marker.top + marker.height / 2
            );

            focusOn(point.x, point.y, zoom);
        },
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
            if (
                !mode ||
                e.target !== e.currentTarget ||
                !Object.hasOwn(KEY_PAN, e.key)
            )
                return;

            e.preventDefault();

            const [dx, dy] = KEY_PAN[e.key as keyof typeof KEY_PAN];

            panBy(dx, dy);
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
            if (!hasHint) return;

            if (e.pointerType === 'touch') {
                if (pointer) setPointer(null);

                return;
            }

            const r = e.currentTarget.getBoundingClientRect();

            setPointer({
                x: e.clientX - r.left,
                y: e.clientY - r.top,
                width: r.width,
                height: r.height,
            });
        },
        onPointerLeave: () => setPointer(null),
    };

    const onBackgroundUp = (e: PointerEvent<HTMLElement>) => {
        bind.onPointerUp(e);

        // a pin gesture whose pointerup lands on the background must not act as a map click
        if (pinGesture.current) {
            pinGesture.current = false;

            return;
        }

        if (wasDragged() || (mode && !insideMapAt(e.clientX, e.clientY)))
            return;

        const zoneId = zoneIdAt(e.target, tool);

        if (zoneId) handlers.onMarkerClick?.(zoneId);
        else handlers.onMapClick?.(mapPointAt(e));
    };

    const sheet = {
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
            pinGesture.current = false;
            bind.onPointerDown(e);
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
            bind.onPointerMove(e);

            const over = zoneIdAt(e.target, tool) ?? null;

            if (over !== hoveredZone) setHoveredZone(over);

            if (tool === 'zone' && draft?.length) setCursor(mapPointAt(e));
        },
        onPointerUp: onBackgroundUp,
        onPointerCancel: bind.onPointerCancel,
        onPointerLeave: () => setHoveredZone(null),
        onDoubleClick: (e: React.MouseEvent<HTMLElement>) => {
            if (mode && !insideMapAt(e.clientX, e.clientY)) return;

            const zoneId = zoneIdAt(e.target, tool);

            if (zoneId) handlers.onMarkerDoubleClick?.(zoneId);
            else handlers.onMapDoubleClick?.(mapPointAt(e));
        },
    };

    const pinCapture = {
        onPointerDownCapture: () => {
            pinGesture.current = true;
        },
        onPointerUpCapture: () => {
            pinGesture.current = false;
        },
    };

    const drag = {
        current: dragging,
        onMove: (id: string, x: number, y: number) =>
            setDragging({ id, point: pointAt(x, y) }),
        onEnd: (id: string, x: number, y: number) => {
            setDragging(null);
            handlers.onMarkerDrag?.(id, pointAt(x, y));
        },
        onCancel: () => setDragging(null),
    };

    return {
        root,
        sheet,
        pinCapture,
        drag,
        preview,
        setPreview,
        hoveredZone,
        pointer,
        cursor,
    };
}
