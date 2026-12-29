'use client';

import { type RefObject, useLayoutEffect, useRef } from 'react';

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

/** A zoom step keeps the selected block centred, else the point that was in the middle */
export function useZoomAnchor({
    stage,
    scale,
    zoom,
    screen,
    selected,
}: {
    stage: RefObject<HTMLElement | null>;
    /** window px per screen px */
    scale: number;
    zoom: number;
    screen: HudSize;
    /** the selected block, in screen pixels */
    selected?: Point & HudSize;
}) {
    const ref = useRef<HTMLDivElement>(null);

    // remembered before a smaller stage clamps the scroll position
    const centre = useRef<Point | null>(null);

    const last = useRef(zoom);

    useLayoutEffect(() => {
        if (last.current === zoom) return;

        last.current = zoom;

        const box = ref.current;

        if (!box || !stage.current) return;

        const target = selected
            ? { x: selected.x + selected.w / 2, y: selected.y + selected.h / 2 }
            : (centre.current ?? { x: screen.w / 2, y: screen.h / 2 });

        const now = centreOf(box, stage.current, scale);

        box.scrollLeft += (target.x - now.x) * scale;
        box.scrollTop += (target.y - now.y) * scale;
        centre.current = target;
    });

    const onScroll = () => {
        if (ref.current && stage.current)
            centre.current = centreOf(ref.current, stage.current, scale);
    };

    return { ref, onScroll };
}
