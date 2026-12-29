'use client';

import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import { clampZoom } from './useStageView';

import type { HudSize } from '@/lib/utils/common/hud-layout';

type Point = { x: number; y: number };

/** zoom factor per wheel px; a line of a mouse wheel counts as this many px */
const WHEEL = 0.002;

const LINE_PX = 16;

/** Which screen pixel sits in the middle of the scroller */
function centreOf(box: Element, stage: Element, scale: number): Point {
    const view = box.getBoundingClientRect();

    const at = stage.getBoundingClientRect();

    return {
        x: (view.left + box.clientWidth / 2 - at.left) / scale,
        y: (view.top + box.clientHeight / 2 - at.top) / scale,
    };
}

const middle = (r: Point & HudSize) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/**
 * Ctrl/Cmd+wheel zooms at the pointer; a zoom step by a button keeps the selected block
 * centred; a selected block that moves or is picked out of sight is brought back.
 */
export function useZoomAnchor({
    stage,
    scale,
    zoom,
    zoomTo,
    screen,
    selected,
}: {
    stage: RefObject<HTMLElement | null>;
    /** window px per screen px */
    scale: number;
    zoom: number;
    zoomTo(next: number): void;
    screen: HudSize;
    /** the selected block, in screen pixels */
    selected?: { id: string; px: Point & HudSize };
}) {
    const ref = useRef<HTMLDivElement>(null);

    // remembered before a smaller stage clamps the scroll position
    const centre = useRef<Point | null>(null);

    const last = useRef(zoom);

    const seen = useRef<{ id: string; at: string } | null>(null);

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
        const box = ref.current;

        if (!box) return;

        const onWheel = (e: WheelEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;

            // otherwise the browser zooms the whole page
            e.preventDefault();
            wheel.current(e);
        };

        box.addEventListener('wheel', onWheel, { passive: false });

        return () => box.removeEventListener('wheel', onWheel);
    }, []);

    useLayoutEffect(() => {
        const zoomed = last.current !== zoom;

        last.current = zoom;

        const before = seen.current;

        const now = selected && {
            id: selected.id,
            at: Object.values(selected.px).join(),
        };

        seen.current = now ?? null;

        const box = ref.current;

        if (!box || !stage.current) return;

        const centreOn = (target: Point) => {
            const from = centreOf(box, stage.current as Element, scale);

            box.scrollLeft += (target.x - from.x) * scale;
            box.scrollTop += (target.y - from.y) * scale;
            centre.current = target;
        };

        const pin = pinned.current;

        pinned.current = null;

        if (zoomed) {
            if (pin) {
                const at = stage.current.getBoundingClientRect();

                box.scrollLeft += at.left + pin.point.x * scale - pin.at.x;
                box.scrollTop += at.top + pin.point.y * scale - pin.at.y;
                centre.current = centreOf(box, stage.current, scale);
            } else
                centreOn(
                    selected
                        ? middle(selected.px)
                        : (centre.current ?? {
                              x: screen.w / 2,
                              y: screen.h / 2,
                          })
                );

            return;
        }

        if (!selected || !now || zoom <= 1) return;

        const picked = before?.id !== now.id;

        if (!picked && before?.at === now.at) return;

        const view = box.getBoundingClientRect();

        const at = stage.current.getBoundingClientRect();

        const { x, y, w, h } = selected.px;

        const left = at.left + x * scale - view.left;

        const top = at.top + y * scale - view.top;

        const right = left + w * scale;

        const bottom = top + h * scale;

        // a picked block may be partly out: scrolling would pull it from under the pointer
        const lost = picked
            ? right <= 0 ||
              bottom <= 0 ||
              left >= box.clientWidth ||
              top >= box.clientHeight
            : left < 0 ||
              top < 0 ||
              right > box.clientWidth ||
              bottom > box.clientHeight;

        if (lost) centreOn(middle(selected.px));
    });

    const onScroll = () => {
        if (ref.current && stage.current)
            centre.current = centreOf(ref.current, stage.current, scale);
    };

    return { ref, onScroll };
}
