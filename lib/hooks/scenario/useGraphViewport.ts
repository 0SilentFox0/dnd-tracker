'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { usePanPinch } from '@/lib/hooks/common';
import { wheelDeltaPx } from '@/lib/utils/common/viewport-math';
import type {
    PositionedGraph,
    PositionedNode,
} from '@/lib/utils/scenario/graph/layout';
import {
    type Box,
    FALLBACK_ASPECT,
    fitBox,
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

    const scale = () => {
        const rect = svgRef.current?.getBoundingClientRect();

        const b = boxRef.current;

        return rect && rect.width > 0 && rect.height > 0
            ? Math.max(b.w / rect.width, b.h / rect.height)
            : 1;
    };

    const zoomAt = useCallback(
        (factor: number, clientX?: number, clientY?: number) => {
            const b = boxRef.current;

            const rect = svgRef.current?.getBoundingClientRect();

            const k = scale();

            const cx =
                rect && clientX !== undefined && rect.width > 0
                    ? b.x + (clientX - rect.left - rect.width / 2) * k + b.w / 2
                    : b.x + b.w / 2;

            const cy =
                rect && clientY !== undefined && rect.height > 0
                    ? b.y + (clientY - rect.top - rect.height / 2) * k + b.h / 2
                    : b.y + b.h / 2;

            setBox(zoomBox(b, factor, cx, cy));
        },
        []
    );

    const gestures = usePanPinch<SVGSVGElement>({
        panLocked: false,
        releaseIdleMouse: true,
        resumePanAfterPinch: true,
        containerRef: svgRef,
        onPan: (dx, dy) => {
            const k = scale();

            setBox((b) => ({ ...b, x: b.x - dx * k, y: b.y - dy * k }));
        },
        onPinch: ({ factor, mx, my }, rect) => {
            if (factor > 0)
                zoomAt(1 / factor, rect.left + mx, rect.top + my);
        },
        onWheel: (e) => {
            e.preventDefault();
            zoomAt(Math.exp(wheelDeltaPx(e) * WHEEL_K), e.clientX, e.clientY);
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
