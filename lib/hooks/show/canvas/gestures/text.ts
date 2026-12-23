import type { Point } from '../layer-gestures';
import type { GestureContext, GestureSession, Press } from './context';

import { hitLayer } from '@/lib/utils/show/layers/geometry';

export const startText = ({ at }: Press): GestureSession => ({
    move: () => undefined,
    show: () => undefined,
    commit: ({ ui }) => ui.setText({ at, value: '' }),
});

/** Double click with the select tool: opens the label under the pointer. */
export function openLabel(
    { layers, aspect, tol, ui }: GestureContext,
    at: Point
) {
    const hit = hitLayer(layers, at, aspect, tol);

    const layer = layers.find((l) => l.id === hit?.layerId);

    const shape =
        layer?.type === 'drawing'
            ? layer.shapes.find((s) => s.id === hit?.shapeId)
            : undefined;

    if (shape?.kind === 'text')
        ui.setText({
            at: shape.at,
            shapeId: shape.id,
            layerId: layer?.id,
            value: shape.text,
        });
}
