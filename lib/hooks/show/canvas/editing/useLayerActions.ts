'use client';

import type { MutableRefObject } from 'react';

import type { FrameInfo, GestureEnv } from '../gestures/context';
import type { CanvasTools } from '../useCanvasTools';
import type { SlideUndo } from '../useSlideUndo';
import type { ZoneTools } from '../useZoneTools';
import { effectLayer } from '../zone-gestures';
import { aspectOf } from './useImageFrame';

import type { LayerBudget } from '@/lib/utils/show/layers/budget';
import {
    duplicateLayer,
    type LayerAction,
} from '@/lib/utils/show/layers/draft-layers';
import { initialOverlayBox } from '@/lib/utils/show/layers/geometry';
import { newLayerId } from '@/lib/utils/show/layers/ids';
import type { Slide } from '@/types/media/show';
import type {
    DrawShape,
    EffectKind,
    LayerPatch,
    OverlaySource,
    SlideLayer,
} from '@/types/media/show-layers';

export interface LayerActions {
    addEffect(kind: EffectKind): void;
    addOverlay(src: OverlaySource, aspect: number | null): void;
    update(layerId: string, patch: LayerPatch): void;
    remove(layerId: string): void;
    move(layerId: string, index: number): void;
    duplicate(layerId: string): void;
}

export function useLayerActions({
    slide,
    budget,
    tools,
    zones,
    frame,
    run,
    refuse,
}: {
    slide: Slide | null;
    budget: LayerBudget | null;
    tools: CanvasTools;
    zones: ZoneTools;
    frame: MutableRefObject<FrameInfo | null>;
    run: SlideUndo['run'];
    refuse: GestureEnv['ui']['notify'];
}) {
    const runWithin = (limits: LayerBudget, action: LayerAction) => {
        const reason = limits.violationAfter([action]);

        if (reason) refuse(reason);
        else run(action);

        return !reason;
    };

    const addLayer = (layer: SlideLayer) => {
        if (!slide) return;

        if (!budget?.canAddLayer) return refuse('layers');

        if (runWithin(budget, { type: 'layerAdd', slideId: slide.id, layer }))
            tools.select({ layerId: layer.id });
    };

    const addShape = (layerId: string, shape: DrawShape) => {
        if (!slide) return;

        if (!budget?.canAddShape(layerId)) return refuse('shapes');

        runWithin(budget, {
            type: 'shapeAdd',
            slideId: slide.id,
            layerId,
            shape,
        });
    };

    const actions: LayerActions = {
        addEffect: (kind) => {
            const picked = zones.picker;

            if (!picked) return;

            zones.openPicker(null);
            addLayer(effectLayer(kind, picked.zone));
        },
        addOverlay: (src, overlayAspect) => {
            addLayer({
                id: newLayerId(),
                type: 'image',
                start: 'auto',
                src,
                box: initialOverlayBox(aspectOf(frame.current), overlayAspect),
                appear: 'none',
            });
            tools.setTool('select');
        },
        update: (layerId, patch) =>
            slide &&
            run({ type: 'layerUpdate', slideId: slide.id, layerId, patch }),
        remove: (layerId) => {
            if (!slide) return;

            run({ type: 'layerRemove', slideId: slide.id, layerId });

            if (tools.selection?.layerId === layerId) tools.select(null);
        },
        move: (layerId, index) =>
            slide &&
            run({ type: 'layerMove', slideId: slide.id, layerId, index }),
        duplicate: (layerId) => {
            const layer = slide?.layers?.find((l) => l.id === layerId);

            if (layer) addLayer(duplicateLayer(layer));
        },
    };

    return { addLayer, addShape, actions };
}
