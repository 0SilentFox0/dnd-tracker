'use client';

import {
    type MouseEvent,
    type MutableRefObject,
    type PointerEvent,
    type RefObject,
    useLayoutEffect,
    useRef,
} from 'react';

import {
    editAction,
    editChanged,
    eraseAlong,
    type Gesture,
    inkCommit,
    inkShape,
    type InkTool,
    type Point,
    previewOf,
    startEdit,
    toolBlocked,
} from './layer-gestures';
import type { CanvasTools } from './useCanvasTools';
import type { SlideUndo } from './useSlideUndo';
import type { ZoneTools } from './useZoneTools';
import {
    POLY_CLOSE_PX,
    polyClose,
    type ZoneGesture,
    type ZoneOutcome,
    zoneRelease,
} from './zone-gestures';

import { usePointerDrag } from '@/lib/hooks/common/usePointerDrag';
import { layerBudget } from '@/lib/utils/show/layers/budget';
import type { LayerPreview } from '@/lib/utils/show/layers/draft-layers';
import {
    type Handle,
    hitLayer,
    type Rect,
    type Size,
    toImagePoint,
} from '@/lib/utils/show/layers/geometry';
import { newShapeId } from '@/lib/utils/show/layers/ids';
import { ZONE_TOOLS } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/show';
import type { SlideLayer } from '@/types/show-layers';

export interface FrameInfo {
    rect: Rect;
    natural: Size;
}

export interface TextDraft {
    at: [number, number];
    shapeId?: string;
    layerId?: string;
    value: string;
}

export interface GestureEnv {
    slide: Slide | null;
    hidden: ReadonlySet<string>;
    tools: CanvasTools;
    undo: SlideUndo;
    zones: Pick<ZoneTools, 'shape' | 'draft' | 'setDraft' | 'openPicker'>;
    frame: MutableRefObject<FrameInfo | null>;
    surfaceRef: RefObject<HTMLDivElement | null>;
    ui: {
        setPreview(p: LayerPreview | null): void;
        setText(t: TextDraft | null): void;
        addLayer(layer: SlideLayer): void;
        notify(reason: 'layers' | 'points' | 'shapes' | 'bytes'): void;
    };
}

const INK_TOOLS: ReadonlySet<string> = new Set([
    'pen',
    'line',
    'arrow',
    'rect',
    'ellipse',
]);

const TOLERANCE_PX = 8;

export function useCanvasGestures(env: GestureEnv) {
    const latest = useRef(env);

    useLayoutEffect(() => {
        latest.current = env;
    });

    const gesture = useRef<Gesture | null>(null);

    const pending = useRef<{ slideId: string; at: Point } | null>(null);

    const read = () => {
        const { slide, hidden, tools, frame, surfaceRef } = latest.current;

        const info = frame.current;

        const el = surfaceRef.current;

        if (!slide || !info || !el) return null;

        const aspect = info.natural.width / info.natural.height;

        const layers = (slide.layers ?? []).filter((l) => !hidden.has(l.id));

        const selected = layers.find((l) => l.id === tools.selection?.layerId);

        return {
            ...latest.current,
            slide,
            aspect,
            layers,
            tol: TOLERANCE_PX / info.rect.width,
            drawLayerId: selected?.type === 'drawing' ? selected.id : null,
            point: (e: { clientX: number; clientY: number }) =>
                toImagePoint(
                    { x: e.clientX, y: e.clientY },
                    el.getBoundingClientRect()
                ),
        };
    };

    function track(e: PointerEvent<HTMLDivElement>, g: Gesture) {
        const c = read();

        if (!c) return;

        const p = c.point(e);

        if (g.kind === 'ink') {
            if (g.tool === 'pen') {
                const n = g.pts.length;

                if (g.pts[n - 2] !== p[0] || g.pts[n - 1] !== p[1])
                    g.pts.push(...p);
            } else {
                g.pts.splice(2, 2, ...p);
                g.square = e.shiftKey;
            }
        } else if (g.kind === 'erase') {
            const hits = eraseAlong(
                c.layers,
                { from: g.last, to: p },
                { aspect: c.aspect, tol: c.tol }
            );

            g.last = p;
            for (const h of hits)
                if (!g.hits.some((x) => x.shapeId === h.shapeId))
                    g.hits.push(h);
        } else if (g.kind === 'edit' || g.kind === 'zone') {
            g.to = p;
            g.square = e.shiftKey;
        }
    }

    function publish(g: Gesture, active: boolean) {
        const c = read();

        if (!c) return;

        if (g.kind === 'zone') {
            if (g.shape !== 'poly' && active)
                c.zones.setDraft({
                    kind: 'drag',
                    shape: g.shape,
                    from: g.from,
                    to: g.to,
                    square: g.square,
                });

            return;
        }

        if (g.kind === 'edit' && !active) return;

        c.ui.setPreview(
            previewOf(g, {
                style: c.tools.style,
                aspect: c.aspect,
                drawLayerId: c.drawLayerId,
            })
        );
    }

    const apply = (o: ZoneOutcome) => {
        const { zones, ui } = latest.current;

        zones.setDraft(o && 'draft' in o ? o.draft : null);

        if (o && 'layer' in o) ui.addLayer(o.layer);
        else if (o && 'picker' in o) zones.openPicker(o.picker);
    };

    const zoneEnd = (g: ZoneGesture, active: boolean) => {
        const c = read();

        const info = latest.current.frame.current;

        if (!c || !info) return;

        apply(
            zoneRelease(g, active, {
                aspect: c.aspect,
                draft: c.zones.draft,
                closeTol: POLY_CLOSE_PX / info.rect.width,
            })
        );
    };

    const closePoly = () => {
        const c = read();

        if (c && ZONE_TOOLS.has(c.tools.tool))
            apply(
                polyClose(c.tools.tool as ZoneGesture['tool'], c.zones.draft)
            );
    };

    const drag = usePointerDrag<HTMLDivElement>({
        threshold: 3,
        onStart: (e) => {
            const c = read();

            if (!c) return false;

            const { tools, ui, aspect, layers, tol } = c;

            const { tool } = tools;

            const p = c.point(e);

            const budget = layerBudget(c.slide);

            gesture.current = null;

            if (toolBlocked(tool, budget, !!c.drawLayerId)) {
                ui.notify('layers');

                return false;
            }

            if (tool === 'text') gesture.current = { kind: 'text', at: p };
            else if (INK_TOOLS.has(tool)) {
                const chain =
                    pending.current?.slideId === c.slide.id
                        ? pending.current.at
                        : null;

                pending.current = null;
                gesture.current = {
                    kind: 'ink',
                    tool: tool as InkTool,
                    id: newShapeId(),
                    pts: [...(chain ?? p), ...p],
                    square: e.shiftKey,
                    chained: !!chain,
                };
            } else if (tool === 'eraser')
                gesture.current = {
                    kind: 'erase',
                    last: p,
                    hits: eraseAlong(layers, { from: p, to: p }, { aspect, tol }),
                };
            else if (ZONE_TOOLS.has(tool))
                gesture.current = {
                    kind: 'zone',
                    tool: tool as 'zoneEffect' | 'zoneReveal',
                    shape: c.zones.shape,
                    from: p,
                    to: p,
                    square: e.shiftKey,
                };
            else if (tool === 'select') {
                const handle = (e.target as Element).closest?.('[data-handle]');

                const target = handle
                    ? tools.selection
                    : hitLayer(layers, p, aspect, tol);

                if (!handle) tools.select(target);

                if (target)
                    gesture.current = startEdit(layers, target, {
                        handle: (handle?.getAttribute('data-handle') ??
                            null) as Handle | null,
                        origin: p,
                        aspect,
                    });
            }

            if (gesture.current) c.ui.setPreview(null);

            return gesture.current !== null;
        },
        onMove: (info, e) => {
            const g = gesture.current;

            if (!g) return;

            track(e, g);
            publish(g, info.active);
        },
        onEnd: (info, e, cancelled) => {
            const g = gesture.current;

            gesture.current = null;

            const c = read();

            if (!g || !c) return;

            c.ui.setPreview(null);

            if (cancelled) return;

            // A preview published here would outlive the commit and ghost over undo.
            track(e, g);

            const { slide, tools, undo, ui } = c;

            switch (g.kind) {
                case 'text':
                    ui.setText({ at: g.at, value: '' });

                    return;
                case 'ink': {
                    const line = g.tool === 'line' || g.tool === 'arrow';

                    if (line && !g.chained && !info.active) {
                        pending.current = {
                            slideId: slide.id,
                            at: [g.pts[0], g.pts[1]],
                        };

                        return;
                    }

                    if (!line && g.tool !== 'pen' && !info.active) return;

                    const shape = inkShape(g, tools.style, c.aspect, true);

                    if (!shape) return;

                    const commit = inkCommit(shape, {
                        slideId: slide.id,
                        budget: layerBudget(slide),
                        drawLayerId: c.drawLayerId,
                    });

                    if (!commit.ok) return ui.notify(commit.reason);

                    undo.run(...commit.actions);

                    if (commit.select) tools.select(commit.select);

                    return;
                }
                case 'erase':
                    undo.run(
                        ...g.hits.flatMap((h) =>
                            h.shapeId
                                ? [
                                      {
                                          type: 'shapeRemove' as const,
                                          slideId: slide.id,
                                          layerId: h.layerId,
                                          shapeId: h.shapeId,
                                      },
                                  ]
                                : []
                        )
                    );

                    return;
                case 'edit':
                    if (info.active && editChanged(g))
                        undo.run(editAction(g, slide.id));

                    return;
                case 'zone':
                    zoneEnd(g, info.active);
            }
        },
    });

    const hover = (e: PointerEvent<HTMLDivElement>) => {
        drag.handlers.onPointerMove(e);

        const c = read();

        const zd = c?.zones.draft;

        if (c && zd?.kind === 'poly' && ZONE_TOOLS.has(c.tools.tool)) {
            c.zones.setDraft({ ...zd, cursor: c.point(e) });

            return;
        }

        const start = pending.current;

        if (!c || !start || start.slideId !== c.slide.id || drag.dragging())
            return;

        const shape = inkShape(
            {
                kind: 'ink',
                tool: c.tools.tool as InkTool,
                id: 'pending',
                pts: [...start.at, ...c.point(e)],
                square: false,
                chained: true,
            },
            c.tools.style,
            c.aspect,
            false
        );

        c.ui.setPreview(
            shape
                ? { kind: 'shape', layerId: c.drawLayerId, shape }
                : null
        );
    };

    const doubleClick = (e: MouseEvent<HTMLDivElement>) => {
        const c = read();

        if (c && ZONE_TOOLS.has(c.tools.tool)) return closePoly();

        if (!c || c.tools.tool !== 'select') return;

        const hit = hitLayer(c.layers, c.point(e), c.aspect, c.tol);

        const layer = c.layers.find((l) => l.id === hit?.layerId);

        const shape =
            layer?.type === 'drawing'
                ? layer.shapes.find((s) => s.id === hit?.shapeId)
                : undefined;

        if (shape?.kind === 'text')
            c.ui.setText({
                at: shape.at,
                shapeId: shape.id,
                layerId: layer?.id,
                value: shape.text,
            });
    };

    return {
        handlers: { ...drag.handlers, onPointerMove: hover },
        onDoubleClick: doubleClick,
        closePoly,
        reset: () => {
            pending.current = null;
            gesture.current = null;
            drag.cancel();
            latest.current.ui.setPreview(null);
        },
    };
}
