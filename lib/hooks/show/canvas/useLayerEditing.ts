'use client';

import {
    type Dispatch,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    useCallback,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { useImageFrame } from './editing/useImageFrame';
import { type LayerActions, useLayerActions } from './editing/useLayerActions';
import { useTextDraft } from './editing/useTextDraft';
import type { GestureEnv, TextDraft } from './gestures/context';
import { handleCanvasKey } from './canvas-keys';
import { toolBlocked } from './layer-gestures';
import { type SelectionFrame, selectionFrame } from './selection-frame';
import { useCanvasGestures } from './useCanvasGestures';
import { type CanvasTools, useCanvasTools } from './useCanvasTools';
import { type SlideUndo, useSlideUndo } from './useSlideUndo';
import { useZoneTools, type ZoneTools } from './useZoneTools';

import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import { type LayerBudget, layerBudget } from '@/lib/utils/show/layers/budget';
import type { LayerPreview } from '@/lib/utils/show/layers/draft-layers';
import type { Rect, Size } from '@/lib/utils/show/layers/geometry';
import type { CanvasToolId } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/show';

export interface LayerEditSurfaceBindings {
    bind(el: HTMLDivElement | null): void;
    handlers: {
        onPointerDown(e: PointerEvent<HTMLDivElement>): void;
        onPointerMove(e: PointerEvent<HTMLDivElement>): void;
        onPointerUp(e: PointerEvent<HTMLDivElement>): void;
        onPointerCancel(e: PointerEvent<HTMLDivElement>): void;
        onDoubleClick(e: MouseEvent<HTMLDivElement>): void;
    };
    selection: SelectionFrame | null;
    aspect: number;
}

export interface LayerEditing {
    tools: CanvasTools;
    undo: SlideUndo;
    budget: LayerBudget | null;
    blocked: ReadonlySet<CanvasToolId>;
    hidden: ReadonlySet<string>;
    toggleHidden(layerId: string): void;
    face: {
        hidden: ReadonlySet<string>;
        preview: LayerPreview | null;
        animate: boolean;
        onFrame(rect: Rect | null, natural: Size | null): void;
    };
    surface: LayerEditSurfaceBindings;
    text: TextDraft | null;
    commitText(value: string | null): void;
    overlayPicker: { open: boolean; setOpen(o: boolean): void };
    zones: ZoneTools;
    actions: LayerActions;
    onKey(e: KeyboardEvent<HTMLElement>): void;
}

const ALL_TOOLS: CanvasToolId[] = [
    'select',
    'pen',
    'line',
    'arrow',
    'rect',
    'ellipse',
    'text',
    'eraser',
    'overlay',
    'zoneEffect',
    'zoneReveal',
];

export function useLayerEditing({
    editor,
    slide,
    notify,
}: {
    editor: { dispatch: Dispatch<DeckDraftAction>; epoch: number };
    slide: Slide | null;
    notify(msg: string): void;
}): LayerEditing {
    const te = useTranslations('showEditor');

    const slideId = slide?.id ?? null;

    const base = useCanvasTools(slideId);

    const zones = useZoneTools(slideId);

    const undo = useSlideUndo(editor, slide);

    const budget = useMemo(() => (slide ? layerBudget(slide) : null), [slide]);

    const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

    const [shown, setShown] = useState<{
        slideId: string | null;
        value: LayerPreview | null;
    }>({ slideId, value: null });

    const preview = shown.slideId === slideId ? shown.value : null;

    const [pickerOpen, setPickerOpen] = useState(false);

    const frame = useImageFrame();

    const surfaceRef = useRef<HTMLDivElement | null>(null);

    const bindSurface = useCallback((el: HTMLDivElement | null) => {
        surfaceRef.current = el;
    }, []);

    const layers = slide?.layers;

    const selection = useMemo(
        () =>
            base.selection &&
            layers?.some((l) => l.id === base.selection?.layerId)
                ? base.selection
                : null,
        [base.selection, layers]
    );

    const selectedLayer = layers?.find((l) => l.id === selection?.layerId);

    const drawLayerId =
        selectedLayer?.type === 'drawing' ? selectedLayer.id : null;

    const blocked = useMemo(
        () =>
            new Set(ALL_TOOLS.filter((t) => toolBlocked(t, budget, !!drawLayerId))),
        [budget, drawLayerId]
    );

    const tools = useMemo<CanvasTools>(
        () => ({ ...base, selection }),
        [base, selection]
    );

    const refuse: GestureEnv['ui']['notify'] = (reason) =>
        notify(te(`budget.${reason}`));

    const { run } = undo;

    const { actions, ...add } = useLayerActions({
        slide,
        budget,
        tools,
        zones,
        frame: frame.ref,
        run,
        refuse,
    });

    const text = useTextDraft({
        slide,
        style: base.style,
        drawLayerId,
        run,
        add,
    });

    const { reset, closePoly, onDoubleClick, handlers } = useCanvasGestures({
        slide,
        hidden,
        tools,
        undo,
        zones,
        frame: frame.ref,
        surfaceRef,
        ui: {
            addLayer: add.addLayer,
            setPreview: (value) => setShown({ slideId, value }),
            setText: text.set,
            notify: refuse,
        },
    });

    const setTool = (t: CanvasToolId) => {
        reset();
        zones.reset();
        text.set(null);

        if (toolBlocked(t, budget, !!drawLayerId)) return refuse('layers');

        if (t === 'overlay') setPickerOpen(true);

        base.setTool(t === 'overlay' ? 'select' : t);
    };

    const onKey = (e: KeyboardEvent<HTMLElement>) =>
        handleCanvasKey(e, {
            undo,
            tool: base.tool,
            selection,
            zones,
            textOpen: text.isOpen(),
            cancelText: () => text.set(null),
            deselect: () => base.select(null),
            setTool,
            reset,
            removeShape: ({ layerId, shapeId }) => {
                if (!slide) return;

                run({ type: 'shapeRemove', slideId: slide.id, layerId, shapeId });
                base.select(null);
            },
            removeLayer: actions.remove,
            addEffect: actions.addEffect,
            closePoly,
        });

    const selectionBox = useMemo(
        () =>
            layers
                ? selectionFrame(layers, selection, {
                      aspect: frame.aspect,
                      preview,
                  })
                : null,
        [layers, selection, preview, frame.aspect]
    );

    return {
        tools: { ...tools, setTool },
        undo,
        budget,
        blocked,
        hidden,
        toggleHidden: (id) =>
            setHidden((prev) => {
                const next = new Set(prev);

                if (!next.delete(id)) next.add(id);

                return next;
            }),
        face: {
            hidden,
            preview,
            animate: zones.animate,
            onFrame: frame.onFrame,
        },
        surface: {
            bind: bindSurface,
            handlers: { ...handlers, onDoubleClick },
            selection: selectionBox,
            aspect: frame.aspect,
        },
        text: text.draft,
        commitText: text.commit,
        overlayPicker: { open: pickerOpen, setOpen: setPickerOpen },
        zones,
        actions,
        onKey,
    };
}
