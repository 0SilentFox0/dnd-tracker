import type { MutableRefObject, RefObject } from 'react';

import type { Commit, Point } from '../layer-gestures';
import type { CanvasTools } from '../useCanvasTools';
import type { SlideUndo } from '../useSlideUndo';
import type { ZoneTools } from '../useZoneTools';

import type { LayerPreview } from '@/lib/utils/show/layers/draft-layers';
import {
    type Rect,
    type Size,
    toImagePoint,
} from '@/lib/utils/show/layers/geometry';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

export interface FrameInfo {
    rect: Rect;
    natural: Size;
}

export interface TextDraft {
    at: Point;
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
        notify(reason: Extract<Commit, { ok: false }>['reason']): void;
    };
}

export interface GestureContext
    extends Pick<GestureEnv, 'tools' | 'undo' | 'zones' | 'ui'> {
    slide: Slide;
    aspect: number;
    frameWidth: number;
    /** Visible layers only: a hidden one is neither hit nor erased. */
    layers: SlideLayer[];
    tol: number;
    drawLayerId: string | null;
    point(e: { clientX: number; clientY: number }): Point;
}

export interface Press {
    at: Point;
    square: boolean;
    target: Element;
}

export interface GestureSession {
    move(c: GestureContext, to: Point, square: boolean): void;
    show(c: GestureContext, active: boolean): void;
    commit(c: GestureContext, active: boolean): void;
    /** Takes back what `show` put outside the preview. */
    cancel?(c: GestureContext): void;
}

const TOLERANCE_PX = 8;

export function readContext(env: GestureEnv): GestureContext | null {
    const { slide, hidden, tools, undo, zones, ui, frame, surfaceRef } = env;

    const info = frame.current;

    const el = surfaceRef.current;

    if (!slide || !info || !el) return null;

    const layers = (slide.layers ?? []).filter((l) => !hidden.has(l.id));

    const selected = layers.find((l) => l.id === tools.selection?.layerId);

    return {
        tools,
        undo,
        zones,
        ui,
        slide,
        aspect: info.natural.width / info.natural.height,
        frameWidth: info.rect.width,
        layers,
        tol: TOLERANCE_PX / info.rect.width,
        drawLayerId: selected?.type === 'drawing' ? selected.id : null,
        point: (e) =>
            toImagePoint(
                { x: e.clientX, y: e.clientY },
                el.getBoundingClientRect()
            ),
    };
}
