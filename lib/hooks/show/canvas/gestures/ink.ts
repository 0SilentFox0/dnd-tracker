import type { MutableRefObject } from 'react';

import {
    inkCommit,
    type InkGesture,
    inkPreview,
    inkShape,
    type InkTool,
    type Point,
} from '../layer-gestures';
import type { GestureContext, GestureSession, Press } from './context';

import { layerBudget } from '@/lib/utils/show/layers/budget';
import { newShapeId } from '@/lib/utils/show/layers/ids';
import type { CanvasToolId } from '@/lib/utils/show/layers/tools';

/** The first click of a two-click line, waiting for the second one. */
export type LineStart = MutableRefObject<{ slideId: string; at: Point } | null>;

const INK_TOOLS: ReadonlySet<CanvasToolId> = new Set<InkTool>([
    'pen',
    'line',
    'arrow',
    'rect',
    'ellipse',
]);

export const isInkTool = (tool: CanvasToolId): tool is InkTool =>
    INK_TOOLS.has(tool);

export function startInk(
    { slide }: GestureContext,
    tool: InkTool,
    { at, square }: Press,
    lineStart: LineStart
): GestureSession {
    const start =
        lineStart.current?.slideId === slide.id ? lineStart.current.at : null;

    lineStart.current = null;

    const g: InkGesture = {
        tool,
        id: newShapeId(),
        pts: [...(start ?? at), ...at],
        square,
    };

    const line = tool === 'line' || tool === 'arrow';

    return {
        move(_, to, shift) {
            if (tool !== 'pen') {
                g.pts.splice(2, 2, ...to);
                g.square = shift;

                return;
            }

            const n = g.pts.length;

            if (g.pts[n - 2] !== to[0] || g.pts[n - 1] !== to[1])
                g.pts.push(...to);
        },
        show: (c) => c.ui.setPreview(inkPreview(g, c)),
        commit(c, active) {
            if (line && !start && !active) {
                lineStart.current = {
                    slideId: c.slide.id,
                    at: [g.pts[0], g.pts[1]],
                };

                return;
            }

            if (!line && tool !== 'pen' && !active) return;

            const shape = inkShape(g, c.tools.style, c.aspect, true);

            if (!shape) return;

            const commit = inkCommit(shape, {
                slideId: c.slide.id,
                budget: layerBudget(c.slide),
                drawLayerId: c.drawLayerId,
            });

            if (!commit.ok) return c.ui.notify(commit.reason);

            c.undo.run(...commit.actions);

            if (commit.select) c.tools.select(commit.select);
        },
    };
}

export function hoverLine(c: GestureContext, start: Point, to: Point) {
    const { tool } = c.tools;

    if (isInkTool(tool))
        c.ui.setPreview(
            inkPreview(
                { tool, id: 'pending', pts: [...start, ...to], square: false },
                c
            )
        );
}
