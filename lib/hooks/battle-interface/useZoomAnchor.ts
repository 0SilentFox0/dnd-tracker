'use client';

import { type RefObject, useLayoutEffect, useRef } from 'react';

import { useWheelZoom } from './useWheelZoom';

import type { HudSize } from '@/lib/utils/common/hud-layout';

type Point = { x: number; y: number };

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

/** Whether the block has to be scrolled back into the box */
function scrollLost(
    box: Element,
    stage: Element,
    {
        px,
        scale,
        picked,
    }: { px: Point & HudSize; scale: number; picked: boolean }
) {
    const view = box.getBoundingClientRect();

    const at = stage.getBoundingClientRect();

    const left = at.left + px.x * scale - view.left;

    const top = at.top + px.y * scale - view.top;

    const right = left + px.w * scale;

    const bottom = top + px.h * scale;

    // a picked block may be partly out: scrolling would pull it from under the pointer
    return picked
        ? right <= 0 ||
              bottom <= 0 ||
              left >= box.clientWidth ||
              top >= box.clientHeight
        : left < 0 ||
              top < 0 ||
              right > box.clientWidth ||
              bottom > box.clientHeight;
}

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

    const pinnedRef = useWheelZoom({ box: ref, stage, scale, zoom, zoomTo });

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

        const pin = pinnedRef.current;

        pinnedRef.current = null;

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

        const lost = scrollLost(box, stage.current, {
            px: selected.px,
            scale,
            picked,
        });

        if (lost) centreOn(middle(selected.px));
    });

    const onScroll = () => {
        if (ref.current && stage.current)
            centre.current = centreOf(ref.current, stage.current, scale);
    };

    return { ref, onScroll };
}
