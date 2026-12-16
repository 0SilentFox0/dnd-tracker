import {
    DRAW_SHAPES_MAX,
    SLIDE_LAYERS_BYTES,
    SLIDE_LAYERS_MAX,
    SLIDE_POINTS_MAX,
} from '@/lib/constants/show';
import type { Slide } from '@/types/show';
import type { DrawShape, SlideLayer } from '@/types/show-layers';

const shapePoints = (shape: DrawShape) =>
    shape.kind === 'stroke'
        ? shape.pts.length / 2
        : shape.kind === 'line' || shape.kind === 'arrow'
          ? 2
          : 0;

export function layerPoints(layers: readonly SlideLayer[]): number {
    let total = 0;

    for (const layer of layers) {
        if (layer.type === 'drawing')
            for (const shape of layer.shapes) total += shapePoints(shape);
        else if (
            (layer.type === 'effect' || layer.type === 'reveal') &&
            layer.zone?.shape === 'poly'
        )
            total += layer.zone.pts.length / 2;
    }

    return total;
}

export const layersBytes = (layers: readonly SlideLayer[]) =>
    JSON.stringify(layers).length;

export interface LayerBudget {
    layers: number;
    points: number;
    bytes: number;
    canAddLayer: boolean;
    canAddPoints(n: number): boolean;
    canAddShape(layerId: string): boolean;
}

export function layerBudget(slide: Slide): LayerBudget {
    const layers = slide.layers ?? [];

    const points = layerPoints(layers);

    const bytes = layers.length ? layersBytes(layers) : 0;

    return {
        layers: layers.length,
        points,
        bytes,
        canAddLayer:
            layers.length < SLIDE_LAYERS_MAX && bytes < SLIDE_LAYERS_BYTES,
        canAddPoints: (n) =>
            points + n <= SLIDE_POINTS_MAX && bytes < SLIDE_LAYERS_BYTES,
        canAddShape: (layerId) => {
            const layer = layers.find((l) => l.id === layerId);

            return (
                layer?.type === 'drawing' &&
                layer.shapes.length < DRAW_SHAPES_MAX &&
                bytes < SLIDE_LAYERS_BYTES
            );
        },
    };
}

export const deckBytes = (draft: { slides: Slide[] }) =>
    JSON.stringify(draft.slides).length;
