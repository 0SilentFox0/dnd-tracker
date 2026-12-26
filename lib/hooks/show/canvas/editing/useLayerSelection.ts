'use client';

import { useMemo } from 'react';

import { toolBlocked } from '../layer-gestures';
import type { CanvasTools } from '../useCanvasTools';

import type { LayerBudget } from '@/lib/utils/show/layers/budget';
import type { CanvasToolId } from '@/lib/utils/show/layers/tools';
import type { SlideLayer } from '@/types/media/show-layers';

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

export function useLayerSelection(
    base: CanvasTools,
    layers: SlideLayer[] | undefined,
    budget: LayerBudget | null
) {
    const picked = base.selection;

    const layer = layers?.find((l) => l.id === picked?.layerId);

    const exists = !!layer;

    const tools = useMemo<CanvasTools>(
        () => ({ ...base, selection: exists ? base.selection : null }),
        [base, exists]
    );

    const drawLayerId = layer?.type === 'drawing' ? layer.id : null;

    const drawing = !!drawLayerId;

    const blocked = useMemo(
        () => new Set(ALL_TOOLS.filter((t) => toolBlocked(t, budget, drawing))),
        [budget, drawing]
    );

    return { tools, drawLayerId, blocked };
}
