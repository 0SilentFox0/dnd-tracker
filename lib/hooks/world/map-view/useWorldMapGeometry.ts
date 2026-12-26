'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

import { WORLD_MAX_ZOOM, WORLD_SNAP_PX } from '@/lib/constants/campaign/world';
import { useElementSize, useViewport } from '@/lib/hooks/common';
import { toMapPoint } from '@/lib/utils/world/geometry';
import {
    mapBoxLayout,
    rectContains,
    visibleMapRect,
} from '@/lib/utils/world/map-box';
import { snapPoint } from '@/lib/utils/world/zones/snap';
import type { MapFocus, MapPoint, Polygon } from '@/types/campaign/world';

const FOCUS_ZOOM = 3;

interface Options {
    aspect: number;
    cover: boolean;
    mode?: string;
    snap?: { zones: Polygon[]; enabled: boolean };
    focus?: MapFocus;
}

export function useWorldMapGeometry({ aspect, cover, mode, snap, focus }: Options) {
    const { ref: outerRef, size } = useElementSize<HTMLDivElement>();

    const { box, crop, minZoom } = mapBoxLayout(size, aspect, cover);

    const viewport = useViewport({
        minZoom,
        maxZoom: WORLD_MAX_ZOOM,
        crop,
    });

    const { zoom, offset, containerRef, focusOn, rescale } = viewport;

    const sized = box.width > 0;

    useEffect(() => {
        if (focus && sized)
            focusOn(focus.point.x, focus.point.y, focus.zoom ?? FOCUS_ZOOM);
    }, [focus, focusOn, sized]);

    const lastWidth = useRef(0);

    useLayoutEffect(() => {
        const prev = lastWidth.current;

        lastWidth.current = box.width;

        // keep the viewed area when the sheet resizes (side panel, fullscreen)
        if (prev > 0 && box.width > 0 && (box.width !== prev || cover))
            rescale(box.width / prev);
    }, [box.width, crop?.x, crop?.y, cover, mode, rescale]);

    const pointAt = (clientX: number, clientY: number): MapPoint =>
        toMapPoint(
            { x: clientX, y: clientY },
            containerRef.current?.getBoundingClientRect() ?? box,
            { zoom, offset }
        );

    const insideMapAt = (clientX: number, clientY: number) => {
        const r = containerRef.current?.getBoundingClientRect();

        if (!r) return null;

        const clip = cover
            ? (outerRef.current?.getBoundingClientRect() ?? null)
            : null;

        return rectContains(
            visibleMapRect(r, { zoom, offset }, clip),
            clientX,
            clientY
        )
            ? pointAt(clientX, clientY)
            : null;
    };

    const snappedAt = (
        clientX: number,
        clientY: number,
        alt: boolean,
        skip?: Polygon | null
    ) => {
        const p = pointAt(clientX, clientY);

        return snap?.enabled && !alt
            ? snapPoint(
                  p,
                  snap.zones.filter((z) => z !== skip),
                  WORLD_SNAP_PX / (box.width * zoom),
                  box.height / box.width
              )
            : p;
    };

    return {
        outerRef,
        size,
        box,
        crop,
        minZoom,
        viewport,
        pointAt,
        insideMapAt,
        snappedAt,
    };
}

export type WorldMapGeometry = ReturnType<typeof useWorldMapGeometry>;
