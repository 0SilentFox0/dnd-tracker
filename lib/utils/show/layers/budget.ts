import {
    DRAW_SHAPES_MAX,
    SLIDE_LAYERS_BYTES,
    SLIDE_LAYERS_MAX,
    SLIDE_POINTS_MAX,
} from '@/lib/constants/media/show';
import { applyLayerAction, type LayerAction } from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/media/show';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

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
    violationAfter(actions: LayerAction[]): BudgetReason | null;
}

export type BudgetReason = 'layers' | 'points' | 'bytes';

function layersViolation(
    layers: readonly SlideLayer[]
): BudgetReason | null {
    if (layers.length > SLIDE_LAYERS_MAX) return 'layers';

    if (layerPoints(layers) > SLIDE_POINTS_MAX) return 'points';

    return layers.length && layersBytes(layers) > SLIDE_LAYERS_BYTES
        ? 'bytes'
        : null;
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
        canAddPoints: (n) => points + n <= SLIDE_POINTS_MAX,
        violationAfter: (actions) =>
            layersViolation(
                actions.reduce(applyLayerAction, slide).layers ?? []
            ),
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
