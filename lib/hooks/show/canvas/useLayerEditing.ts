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

import {
    type SelectionFrame,
    selectionFrame,
    toolBlocked,
} from './layer-gestures';
import {
    type FrameInfo,
    type TextDraft,
    useCanvasGestures,
} from './useCanvasGestures';
import { type CanvasTools, useCanvasTools } from './useCanvasTools';
import { type SlideUndo, useSlideUndo } from './useSlideUndo';

import { chordBlocked } from '@/lib/hooks/common/shortcut-guard';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import { type LayerBudget, layerBudget } from '@/lib/utils/show/layers/budget';
import {
    duplicateLayer,
    type LayerPreview,
} from '@/lib/utils/show/layers/draft-layers';
import {
    initialOverlayBox,
    type Rect,
    type Size,
} from '@/lib/utils/show/layers/geometry';
import { newLayerId, newShapeId } from '@/lib/utils/show/layers/ids';
import {
    type CanvasToolId,
    toolForCode,
} from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/show';
import type { LayerPatch, OverlaySource, SlideLayer } from '@/types/show-layers';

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
    actions: {
        addOverlay(src: OverlaySource, aspect: number | null): void;
        update(layerId: string, patch: LayerPatch): void;
        remove(layerId: string): void;
        move(layerId: string, index: number): void;
        duplicate(layerId: string): void;
    };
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

    const undo = useSlideUndo(editor, slide);

    const budget = useMemo(() => (slide ? layerBudget(slide) : null), [slide]);

    const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

    const [shown, setShown] = useState<{
        slideId: string | null;
        value: LayerPreview | null;
    }>({ slideId, value: null });

    const [draft, setDraft] = useState<TextDraft | null>(null);

    const draftRef = useRef(draft);

    const [pickerOpen, setPickerOpen] = useState(false);

    const frame = useRef<FrameInfo | null>(null);

    const [frameInfo, setFrameInfo] = useState<FrameInfo | null>(null);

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

    const drawingSelected = selectedLayer?.type === 'drawing';

    const blocked = useMemo(
        () =>
            new Set(
                ALL_TOOLS.filter((t) => toolBlocked(t, budget, drawingSelected))
            ),
        [budget, drawingSelected]
    );

    const setText = useCallback((t: TextDraft | null) => {
        draftRef.current = t;
        setDraft(t);
    }, []);

    const preview = shown.slideId === slideId ? shown.value : null;

    const tools = useMemo<CanvasTools>(
        () => ({ ...base, selection }),
        [base, selection]
    );

    const gestures = useCanvasGestures({
        slide,
        hidden,
        tools,
        undo,
        frame,
        surfaceRef,
        ui: {
            setPreview: (value) => setShown({ slideId, value }),
            setText,
            notify: (reason) => notify(te(`budget.${reason}`)),
        },
    });

    const { reset } = gestures;

    const setTool = (t: CanvasToolId) => {
        reset();
        setText(null);

        if (toolBlocked(t, budget, drawingSelected))
            return notify(te('budget.layers'));

        if (t === 'overlay') {
            setPickerOpen(true);
            base.setTool('select');

            return;
        }

        base.setTool(t);
    };

    const onFrame = useCallback(
        (rect: Rect | null, natural: Size | null) => {
            const next = rect && natural ? { rect, natural } : null;

            const prev = frame.current;

            if (
                prev &&
                next &&
                prev.natural.width === next.natural.width &&
                prev.natural.height === next.natural.height &&
                prev.rect.left === next.rect.left &&
                prev.rect.top === next.rect.top &&
                prev.rect.width === next.rect.width &&
                prev.rect.height === next.rect.height
            )
                return;

            frame.current = next;
            setFrameInfo(next);
        },
        []
    );

    const aspect = () => {
        const n = frame.current?.natural;

        return n ? n.width / n.height : 1;
    };

    const { run } = undo;

    const addLayer = (layer: SlideLayer) => {
        if (!slide) return;

        if (!budget?.canAddLayer) return notify(te('budget.layers'));

        const action = { type: 'layerAdd', slideId: slide.id, layer } as const;

        const reason = budget.violationAfter([action]);

        if (reason) return notify(te(`budget.${reason}`));

        run(action);
        base.select({ layerId: layer.id });
    };

    const actions: LayerEditing['actions'] = {
        addOverlay: (src, overlayAspect) => {
            addLayer({
                id: newLayerId(),
                type: 'image',
                start: 'auto',
                src,
                box: initialOverlayBox(aspect(), overlayAspect),
                appear: 'none',
            });
            base.setTool('select');
        },
        update: (layerId, patch) =>
            slide && run({ type: 'layerUpdate', slideId: slide.id, layerId, patch }),
        remove: (layerId) => {
            if (!slide) return;

            run({ type: 'layerRemove', slideId: slide.id, layerId });

            if (selection?.layerId === layerId) base.select(null);
        },
        move: (layerId, index) =>
            slide && run({ type: 'layerMove', slideId: slide.id, layerId, index }),
        duplicate: (layerId) => {
            const layer = layers?.find((l) => l.id === layerId);

            if (layer) addLayer(duplicateLayer(layer));
        },
    };

    const commitText = (value: string | null) => {
        const t = draftRef.current;

        setText(null);

        if (!t || value === null || !slide) return;

        const text = value.trim();

        if (t.shapeId && t.layerId) {
            const { layerId, shapeId } = t;

            run(
                text
                    ? {
                          type: 'shapeUpdate',
                          slideId: slide.id,
                          layerId,
                          shapeId,
                          patch: { text },
                      }
                    : { type: 'shapeRemove', slideId: slide.id, layerId, shapeId }
            );

            return;
        }

        if (!text) return;

        const { color, width } = base.style;

        const shape = {
            id: newShapeId(),
            kind: 'text' as const,
            at: t.at,
            text,
            color,
            width,
            size: width,
        };

        if (selectedLayer?.type === 'drawing') {
            if (!budget?.canAddShape(selectedLayer.id))
                return notify(te('budget.shapes'));

            const action = {
                type: 'shapeAdd',
                slideId: slide.id,
                layerId: selectedLayer.id,
                shape,
            } as const;

            const reason = budget.violationAfter([action]);

            if (reason) return notify(te(`budget.${reason}`));

            run(action);

            return;
        }

        addLayer({
            id: newLayerId(),
            type: 'drawing',
            start: 'auto',
            shapes: [shape],
        });
    };

    const onKey = (e: KeyboardEvent<HTMLElement>) => {
        if (
            (e.target as Element | null)?.closest?.('input, textarea') ||
            chordBlocked(e.nativeEvent)
        )
            return;

        const mod = e.ctrlKey || e.metaKey;

        if (mod && !e.altKey && e.code === 'KeyZ') {
            e.preventDefault();

            if (e.shiftKey) undo.redo();
            else undo.undo();

            return;
        }

        if (e.code === 'Escape') {
            if (draftRef.current) setText(null);
            else if (selection) base.select(null);
            else if (base.tool !== 'select') setTool('select');
            else reset();

            return;
        }

        if (
            selection &&
            !mod &&
            (e.key === 'Delete' || e.key === 'Backspace')
        ) {
            e.preventDefault();

            if (selection.shapeId && slide) {
                run({
                    type: 'shapeRemove',
                    slideId: slide.id,
                    layerId: selection.layerId,
                    shapeId: selection.shapeId,
                });
                base.select(null);
            } else actions.remove(selection.layerId);

            return;
        }

        if (mod || e.altKey || e.shiftKey) return;

        const tool = toolForCode(e.code);

        if (tool) setTool(tool);
    };

    const selectionBox = useMemo(
        () =>
            layers
                ? selectionFrame(layers, selection, {
                      aspect: frameInfo
                          ? frameInfo.natural.width / frameInfo.natural.height
                          : 1,
                      preview,
                  })
                : null,
        [layers, selection, preview, frameInfo]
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
        face: { hidden, preview, animate: false, onFrame },
        surface: {
            bind: bindSurface,
            handlers: {
                ...gestures.handlers,
                onDoubleClick: gestures.onDoubleClick,
            },
            selection: selectionBox,
        },
        text: draft,
        commitText,
        overlayPicker: { open: pickerOpen, setOpen: setPickerOpen },
        actions,
        onKey,
    };
}
