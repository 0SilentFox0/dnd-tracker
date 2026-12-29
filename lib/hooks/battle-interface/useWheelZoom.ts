'use client';

import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import { clampZoom } from './useStageView';

type Point = { x: number; y: number };

/** zoom factor per wheel px; a line of a mouse wheel counts as this many px */
const WHEEL = 0.002;

const LINE_PX = 16;

/** Ctrl/Cmd+wheel over `box`; returns the screen pixel to keep under the pointer */
export function useWheelZoom({
    box,
    stage,
    scale,
    zoom,
    zoomTo,
}: {
    box: RefObject<HTMLElement | null>;
    stage: RefObject<HTMLElement | null>;
    /** window px per screen px */
    scale: number;
    zoom: number;
    zoomTo(next: number): void;
}) {
    /** the screen pixel under the wheeling pointer, and where the pointer is */
    const pinned = useRef<{ point: Point; at: Point } | null>(null);

    const wheel = useRef<(e: WheelEvent) => void>(() => {});

    const current = useRef(zoom);

    useLayoutEffect(() => {
        current.current = zoom;

        wheel.current = (e) => {
            const at = stage.current?.getBoundingClientRect();

            const delta = e.deltaMode ? e.deltaY * LINE_PX : e.deltaY;

            const next = clampZoom(current.current * Math.exp(-delta * WHEEL));

            if (!at || next === current.current) return;

            current.current = next;
            pinned.current = {
                point: pinned.current?.point ?? {
                    x: (e.clientX - at.left) / scale,
                    y: (e.clientY - at.top) / scale,
                },
                at: { x: e.clientX, y: e.clientY },
            };
            zoomTo(next);
        };
    });

    useEffect(() => {
        const target = box.current;

        if (!target) return;

        const onWheel = (e: WheelEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;

            // otherwise the browser zooms the whole page
            e.preventDefault();
            wheel.current(e);
        };

        target.addEventListener('wheel', onWheel, { passive: false });

        return () => target.removeEventListener('wheel', onWheel);
    }, [box]);

    return pinned;
}
