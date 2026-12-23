'use client';

import { useCallback, useRef, useState } from 'react';

import type { TextDraft } from '../gestures/context';
import type { InkStyle } from '../layer-gestures';
import type { SlideUndo } from '../useSlideUndo';

import { newLayerId, newShapeId } from '@/lib/utils/show/layers/ids';
import type { Slide } from '@/types/show';
import type { DrawShape, SlideLayer } from '@/types/show-layers';

/** The label being typed: a new one, or an existing shape opened by a double click. */
export function useTextDraft({
    slide,
    style,
    drawLayerId,
    run,
    add,
}: {
    slide: Slide | null;
    style: InkStyle;
    drawLayerId: string | null;
    run: SlideUndo['run'];
    add: {
        addLayer(layer: SlideLayer): void;
        addShape(layerId: string, shape: DrawShape): void;
    };
}) {
    const [draft, setDraft] = useState<TextDraft | null>(null);

    const latest = useRef(draft);

    const set = useCallback((t: TextDraft | null) => {
        latest.current = t;
        setDraft(t);
    }, []);

    const commit = (value: string | null) => {
        const t = latest.current;

        set(null);

        if (!t || value === null || !slide) return;

        const text = value.trim();

        if (t.shapeId && t.layerId) {
            const at = {
                slideId: slide.id,
                layerId: t.layerId,
                shapeId: t.shapeId,
            };

            run(
                text
                    ? { type: 'shapeUpdate', ...at, patch: { text } }
                    : { type: 'shapeRemove', ...at }
            );

            return;
        }

        if (!text) return;

        const { color, width } = style;

        const shape: DrawShape = {
            id: newShapeId(),
            kind: 'text',
            at: t.at,
            text,
            color,
            width,
            size: width,
        };

        if (drawLayerId) add.addShape(drawLayerId, shape);
        else
            add.addLayer({
                id: newLayerId(),
                type: 'drawing',
                start: 'auto',
                shapes: [shape],
            });
    };

    return { draft, set, commit, isOpen: () => !!latest.current };
}
