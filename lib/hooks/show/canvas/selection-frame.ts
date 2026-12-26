import type { Point, Target } from './layer-gestures';

import {
    type LayerPreview,
    withPreview,
} from '@/lib/utils/show/layers/draft-layers';
import { type Handle, shapeBounds } from '@/lib/utils/show/layers/geometry';
import { layerZone, zoneBounds } from '@/lib/utils/show/layers/zones';
import type { Box, SlideLayer } from '@/types/media/show-layers';

const CORNERS: [Handle, number, number][] = [
    ['nw', 0, 0],
    ['ne', 1, 0],
    ['sw', 0, 1],
    ['se', 1, 1],
];

export interface SelectionFrame {
    box: Box;
    handles: { id: Handle; at: Point }[];
}

export function selectionFrame(
    layers: SlideLayer[],
    selection: Target | null,
    view: { aspect: number; preview: LayerPreview | null }
): SelectionFrame | null {
    if (!selection) return null;

    const layer = withPreview(layers, view.preview).find(
        (l) => l.id === selection.layerId
    );

    const corners = (b: Box): SelectionFrame['handles'] =>
        CORNERS.map(([id, fx, fy]) => ({
            id,
            at: [b.x + b.w * fx, b.y + b.h * fy],
        }));

    if (layer?.type === 'image')
        return { box: layer.box, handles: corners(layer.box) };

    const zone = layer && layerZone(layer);

    if (zone) {
        const box = zoneBounds(zone);

        return {
            box,
            handles: zone.shape === 'poly' ? [] : corners(box),
        };
    }

    if (layer?.type !== 'drawing') return null;

    const shape = layer.shapes.find((s) => s.id === selection.shapeId);

    if (!shape) return null;

    const box = shapeBounds(shape, view.aspect);

    if (shape.kind === 'rect' || shape.kind === 'ellipse')
        return { box, handles: corners(box) };

    if (shape.kind === 'line' || shape.kind === 'arrow')
        return {
            box,
            handles: [
                { id: 'p0', at: [shape.pts[0], shape.pts[1]] },
                { id: 'p1', at: [shape.pts[2], shape.pts[3]] },
            ],
        };

    return { box, handles: [] };
}
