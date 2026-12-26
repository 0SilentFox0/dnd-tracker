import { clamp } from '@/lib/utils/common/clamp';
import { newLayerId, newShapeId } from '@/lib/utils/show/layers/ids';
import type { Slide } from '@/types/media/show';
import type {
    Box,
    DrawShape,
    LayerPatch,
    ShapePatch,
    SlideLayer,
    Zone,
} from '@/types/media/show-layers';

export type LayerAction =
    | { type: 'layerAdd'; slideId: string; layer: SlideLayer }
    | {
          type: 'layerUpdate';
          slideId: string;
          layerId: string;
          patch: LayerPatch;
      }
    | { type: 'layerRemove'; slideId: string; layerId: string }
    | { type: 'layerMove'; slideId: string; layerId: string; index: number }
    | { type: 'shapeAdd'; slideId: string; layerId: string; shape: DrawShape }
    | {
          type: 'shapeUpdate';
          slideId: string;
          layerId: string;
          shapeId: string;
          patch: ShapePatch;
      }
    | {
          type: 'shapeRemove';
          slideId: string;
          layerId: string;
          shapeId: string;
      };

export type LayerPreview =
    | { kind: 'shape'; layerId: string | null; shape: DrawShape }
    | { kind: 'moveShape'; layerId: string; shape: DrawShape }
    | { kind: 'moveBox'; layerId: string; box: Box }
    | { kind: 'moveZone'; layerId: string; zone: Zone }
    | { kind: 'erase'; layerId: string; shapeIds: string[] };

export function bucketOf(layer: SlideLayer): number {
    switch (layer.type) {
        case 'image':
            return 3;
        case 'drawing':
            return 5;
        case 'effect':
            return layer.kind === 'darkness' ? 2 : 4;
        case 'reveal':
            return 6;
    }
}

export function moveLayerInBucket(
    layers: SlideLayer[],
    id: string,
    index: number
): SlideLayer[] {
    const layer = layers.find((l) => l.id === id);

    if (!layer) return layers;

    const b = bucketOf(layer);

    const peers = layers.filter((l) => bucketOf(l) === b);

    const from = peers.indexOf(layer);

    const to = clamp(index, 0, peers.length - 1);

    if (from === to) return layers;

    const reordered = [...peers];

    reordered.splice(from, 1);
    reordered.splice(to, 0, layer);

    let k = 0;

    return layers.map((l) => (bucketOf(l) === b ? reordered[k++] : l));
}

export function duplicateLayer(layer: SlideLayer): SlideLayer {
    const copy = structuredClone(layer);

    return {
        ...copy,
        id: newLayerId(),
        ...(copy.type === 'drawing' && {
            shapes: copy.shapes.map((s) => ({ ...s, id: newShapeId() })),
        }),
    };
}

const LAYER_KEYS: Record<SlideLayer['type'], readonly (keyof LayerPatch)[]> = {
    drawing: ['start'],
    image: ['start', 'box', 'appear', 'src'],
    effect: ['start', 'zone', 'intensity'],
    reveal: ['start', 'zone', 'cover'],
};

function patchLayer(layer: SlideLayer, patch: LayerPatch): SlideLayer {
    const next: SlideLayer = { ...layer };

    if ('name' in patch) {
        if (patch.name) next.name = patch.name;
        else delete next.name;
    }

    for (const key of LAYER_KEYS[layer.type])
        if (patch[key] !== undefined) Object.assign(next, { [key]: patch[key] });

    return next;
}

function patchShape(shape: DrawShape, patch: ShapePatch): DrawShape {
    const next: Record<string, unknown> = { ...shape };

    const keys: (keyof ShapePatch)[] = ['color', 'width'];

    if (shape.kind === 'text') keys.push('at', 'text', 'size');
    else if (shape.kind === 'rect' || shape.kind === 'ellipse')
        keys.push('box');
    else keys.push('pts');

    for (const key of keys)
        if (patch[key] !== undefined) next[key] = patch[key];

    return next as DrawShape;
}

export const withLayers = (slide: Slide, layers: SlideLayer[]): Slide => {
    const { layers: _old, ...rest } = slide;

    return layers.length ? { ...rest, layers } : rest;
};

const mapDrawing = (
    slide: Slide,
    layerId: string,
    fn: (shapes: DrawShape[]) => DrawShape[] | null
): Slide => {
    const layers = slide.layers ?? [];

    const at = layers.findIndex((l) => l.id === layerId);

    const layer = layers[at];

    if (layer?.type !== 'drawing') return slide;

    const shapes = fn(layer.shapes);

    if (!shapes) return slide;

    return withLayers(
        slide,
        layers.map((l, i) => (i === at ? { ...layer, shapes } : l))
    );
};

export function applyLayerAction(slide: Slide, action: LayerAction): Slide {
    const layers = slide.layers ?? [];

    switch (action.type) {
        case 'layerAdd':
            return withLayers(slide, [...layers, action.layer]);
        case 'layerUpdate': {
            if (!layers.some((l) => l.id === action.layerId)) return slide;

            return withLayers(
                slide,
                layers.map((l) =>
                    l.id === action.layerId ? patchLayer(l, action.patch) : l
                )
            );
        }
        case 'layerRemove':
            return layers.some((l) => l.id === action.layerId)
                ? withLayers(
                      slide,
                      layers.filter((l) => l.id !== action.layerId)
                  )
                : slide;
        case 'layerMove': {
            const moved = moveLayerInBucket(
                layers,
                action.layerId,
                action.index
            );

            return moved === layers ? slide : withLayers(slide, moved);
        }
        case 'shapeAdd':
            return mapDrawing(slide, action.layerId, (shapes) => [
                ...shapes,
                action.shape,
            ]);
        case 'shapeUpdate':
            return mapDrawing(slide, action.layerId, (shapes) =>
                shapes.some((s) => s.id === action.shapeId)
                    ? shapes.map((s) =>
                          s.id === action.shapeId
                              ? patchShape(s, action.patch)
                              : s
                      )
                    : null
            );
        case 'shapeRemove':
            return mapDrawing(slide, action.layerId, (shapes) =>
                shapes.some((s) => s.id === action.shapeId)
                    ? shapes.filter((s) => s.id !== action.shapeId)
                    : null
            );
    }
}

const PREVIEW_LAYER_ID = 'preview-layer';

export function withPreview(
    layers: SlideLayer[],
    preview: LayerPreview | null
): SlideLayer[] {
    if (!preview) return layers;

    if (preview.kind === 'erase')
        return layers.map((layer) =>
            layer.type === 'drawing'
                ? {
                      ...layer,
                      shapes: layer.shapes.filter(
                          (s) => !preview.shapeIds.includes(s.id)
                      ),
                  }
                : layer
        );

    if (preview.kind === 'shape' && preview.layerId === null)
        return [
            ...layers,
            {
                id: PREVIEW_LAYER_ID,
                type: 'drawing',
                start: 'auto',
                shapes: [preview.shape],
            },
        ];

    return layers.map((layer) => {
        if (layer.id !== preview.layerId) return layer;

        if (preview.kind === 'moveBox')
            return layer.type === 'image'
                ? { ...layer, box: preview.box }
                : layer;

        if (preview.kind === 'moveZone')
            return layer.type === 'effect' || layer.type === 'reveal'
                ? { ...layer, zone: preview.zone }
                : layer;

        if (layer.type !== 'drawing') return layer;

        switch (preview.kind) {
            case 'shape':
                return { ...layer, shapes: [...layer.shapes, preview.shape] };
            case 'moveShape':
                return {
                    ...layer,
                    shapes: layer.shapes.map((s) =>
                        s.id === preview.shape.id ? preview.shape : s
                    ),
                };
        }
    });
}
