import { type MouseEvent, type PointerEvent, useReducer, useRef, useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { vi } from 'vitest';

import type { FrameInfo, TextDraft } from '../gestures/context';
import { useCanvasGestures } from '../useCanvasGestures';
import { useCanvasTools } from '../useCanvasTools';
import { useSlideUndo } from '../useSlideUndo';
import { useZoneTools } from '../useZoneTools';

import { type DeckDraftAction, deckDraftReducer } from '@/lib/utils/show/deck-draft';
import type { LayerPreview } from '@/lib/utils/show/layers/draft-layers';
import type { CanvasToolId } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/media/show';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

// 1000 x 500 px on screen, so 10 px are 0.01 across and 0.02 down
const FRAME: FrameInfo = {
    rect: { left: 0, top: 0, width: 1000, height: 500 },
    natural: { width: 2000, height: 1000 },
};

export type XY = [number, number];

export const rect = (id: string, x: number): DrawShape => ({
    id,
    kind: 'rect',
    color: 'gold',
    width: 'm',
    box: { x, y: 0.2, w: 0.2, h: 0.2 },
});

export const drawing = (id: string, ...shapes: DrawShape[]): SlideLayer => ({ id, type: 'drawing', start: 'auto', shapes });

export const overlay = (id: string): SlideLayer => ({
    id,
    type: 'image',
    start: 'auto',
    src: { kind: 'upload', url: '/o.png' },
    box: { x: 0.1, y: 0.1, w: 0.3, h: 0.4 },
    appear: 'none',
});

export const reveal: SlideLayer = {
    id: 'rv',
    type: 'reveal',
    start: 'auto',
    zone: { shape: 'rect', box: { x: 0.1, y: 0.1, w: 0.4, h: 0.4 } },
    cover: 'dark',
};

export const slideOf = (...layers: SlideLayer[]): Slide => ({ id: 'sl', imageUrl: '/a.png', ...(layers.length && { layers }) });

const surface = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 500 }) } as HTMLDivElement;

export function setup(initial: Slide = slideOf(), opts: { hidden?: string[]; frame?: FrameInfo | null; tool?: CanvasToolId } = {}) {
    const notify = vi.fn();

    const added = vi.fn();

    const actions: DeckDraftAction[] = [];

    const hidden = new Set(opts.hidden);

    const hook = renderHook(() => {
        const [draft, reduce] = useReducer(deckDraftReducer, { title: 'T', slides: [initial, { ...slideOf(), id: 'other' }] });

        const [at, goTo] = useState(0);

        const slide = draft.slides[at] ?? null;

        const slideId = slide?.id ?? null;

        const [dispatch] = useState(() => (a: DeckDraftAction) => {
            actions.push(a);
            reduce(a);
        });

        const tools = useCanvasTools(slideId);

        const zones = useZoneTools(slideId);

        const undo = useSlideUndo({ dispatch, epoch: 0 }, slide);

        const frame = useRef<FrameInfo | null>(opts.frame === undefined ? FRAME : opts.frame);

        const surfaceRef = useRef<HTMLDivElement | null>(surface);

        // scoped to the slide, as in useLayerEditing
        const [shown, setShown] = useState<{ slideId: string | null; value: LayerPreview | null }>({ slideId, value: null });

        const preview = shown.slideId === slideId ? shown.value : null;

        const [text, setText] = useState<TextDraft | null>(null);

        const gestures = useCanvasGestures({
            slide,
            hidden,
            tools,
            undo,
            zones,
            frame,
            surfaceRef,
            ui: { setPreview: (value) => setShown({ slideId, value }), setText, addLayer: added, notify },
        });

        return { slide, goTo, tools, zones, undo, preview, text, gestures };
    });

    const now = () => hook.result.current;

    const historySize = () => {
        let n = 0;

        while (now().undo.canUndo) {
            act(() => now().undo.undo());
            n++;
        }

        return n;
    };

    const h = {
        now,
        notify,
        added,
        actions,
        historySize,
        unmount: hook.unmount,
        layers: () => now().slide?.layers ?? [],
        tool: (t: CanvasToolId) => act(() => now().tools.setTool(t)),
    };

    if (opts.tool) h.tool(opts.tool);

    return h;
}

export type Harness = ReturnType<typeof setup>;

type Extra = { shift?: boolean; id?: number; handle?: string; captured?: boolean };

export const ptr = ([x, y]: XY, { shift = false, id = 1, handle, captured = true }: Extra = {}) => {
    const target = document.createElement('div');

    if (handle) target.setAttribute('data-handle', handle);

    return {
        clientX: x,
        clientY: y,
        pointerId: id,
        shiftKey: shift,
        target,
        currentTarget: { setPointerCapture: () => {}, releasePointerCapture: () => {}, hasPointerCapture: () => captured },
    } as unknown as PointerEvent<HTMLDivElement>;
};

export const down = (h: Harness, p: XY, extra?: Extra) => act(() => h.now().gestures.handlers.onPointerDown(ptr(p, extra)));

export const move = (h: Harness, p: XY, extra?: Extra) => act(() => h.now().gestures.handlers.onPointerMove(ptr(p, extra)));

export const up = (h: Harness, p: XY, extra?: Extra) => act(() => h.now().gestures.handlers.onPointerUp(ptr(p, extra)));

export const cancel = (h: Harness, p: XY) => act(() => h.now().gestures.handlers.onPointerCancel(ptr(p)));

export const click = (h: Harness, p: XY, extra?: Extra) => {
    down(h, p, extra);
    up(h, p, extra);
};

export const drag = (h: Harness, points: XY[], extra?: Extra) => {
    down(h, points[0], extra);
    for (const p of points.slice(1)) move(h, p, extra);
    up(h, points[points.length - 1], extra);
};

export const doubleClick = (h: Harness, [x, y]: XY) =>
    act(() => h.now().gestures.onDoubleClick({ clientX: x, clientY: y } as MouseEvent<HTMLDivElement>));
