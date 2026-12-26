'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { usePanPinch } from '@/lib/hooks/common';
import { wheelDeltaPx, wheelSwipe } from '@/lib/utils/common/camera';
import type {
    PositionedGraph,
    PositionedNode,
} from '@/lib/utils/scenario/graph/layout';
import {
    type Box,
    FALLBACK_ASPECT,
    fitBox,
    type Frame,
    panBox,
    WHEEL_K,
    zoomBox,
} from '@/lib/utils/scenario/graph/viewport';

export function useGraphViewport(
    graph: PositionedGraph,
    focus: { id: string; n: number } | null,
    byId: ReadonlyMap<string, PositionedNode>
) {
    const svgRef = useRef<SVGSVGElement>(null);

    const aspect = useCallback(() => {
        const rect = svgRef.current?.getBoundingClientRect();

        return rect && rect.width > 0 && rect.height > 0
            ? rect.width / rect.height
            : FALLBACK_ASPECT;
    }, []);

    const [box, setBox] = useState<Box>(() => fitBox(graph, FALLBACK_ASPECT));

    const boxRef = useRef(box);

    useEffect(() => {
        boxRef.current = box;
    }, [box]);

    const fit = useCallback(
        () => setBox(fitBox(graph, aspect())),
        [graph, aspect]
    );

    const [fittedTo, setFittedTo] = useState(graph.bounds);

    if (fittedTo !== graph.bounds) {
        setFittedTo(graph.bounds);
        setBox(fitBox(graph, FALLBACK_ASPECT));
    }

    const [seenFocus, setSeenFocus] = useState(focus);

    const pending = focus !== seenFocus && focus ? byId.get(focus.id) : null;

    if (focus !== seenFocus && (!focus || pending)) {
        setSeenFocus(focus);

        const node = pending;

        if (node)
            setBox((b) => ({ ...b, x: node.x - b.w / 2, y: node.y - b.h / 2 }));
    }

    /** The element; one without a size shows the box one to one. */
    const frameOf = useCallback((b: Box): { frame: Frame; rect?: DOMRect } => {
        const rect = svgRef.current?.getBoundingClientRect();

        return rect && rect.width > 0 && rect.height > 0
            ? { frame: { w: rect.width, h: rect.height }, rect }
            : { frame: { w: b.w, h: b.h } };
    }, []);

    const zoomAt = useCallback(
        (factor: number, clientX?: number, clientY?: number) => {
            const b = boxRef.current;

            const { frame, rect } = frameOf(b);

            const at =
                rect && clientX !== undefined && clientY !== undefined
                    ? { x: clientX - rect.left, y: clientY - rect.top }
                    : undefined;

            // over the box as it will be: a pan of the same gesture may not be rendered yet
            setBox((now) => zoomBox(now, factor, frame, at));
        },
        [frameOf]
    );

    const panBy = useCallback(
        (dx: number, dy: number) =>
            setBox((b) => panBox(b, dx, dy, frameOf(b).frame)),
        [frameOf]
    );

    const gestures = usePanPinch<SVGSVGElement>({
        panLocked: false,
        releaseIdleMouse: true,
        resumePanAfterPinch: true,
        containerRef: svgRef,
        onPan: panBy,
        // the view follows the middle of the fingers and zooms around it
        onPinch: ({ factor, mx, my, dmx, dmy }, rect) => {
            panBy(dmx, dmy);

            if (factor > 0) zoomAt(1 / factor, rect.left + mx, rect.top + my);
        },
        onWheel: (e) => {
            e.preventDefault();

            const swipe = wheelSwipe(e);

            if (swipe) panBy(swipe.x, swipe.y);
            else
                zoomAt(
                    Math.exp(wheelDeltaPx(e) * WHEEL_K),
                    e.clientX,
                    e.clientY
                );
        },
    });

    const onClickCapture = (e: { stopPropagation: () => void }) => {
        if (gestures.consumeDrag()) e.stopPropagation();
    };

    return {
        svgRef,
        box,
        zoomAt,
        fit,
        handlers: { ...gestures.bind, onClickCapture },
    };
}
