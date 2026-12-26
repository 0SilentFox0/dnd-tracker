import { describe, expect, it } from 'vitest';

import {
    applyLayerAction,
    duplicateLayer,
    moveLayerInBucket,
    withPreview,
} from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/media/show';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

const shape = (id: string, extra: Partial<DrawShape> = {}): DrawShape =>
    ({
        id,
        kind: 'rect',
        color: 'gold',
        width: 'm',
        box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
        ...extra,
    }) as DrawShape;

const drawing = (id: string, shapes: DrawShape[] = []): SlideLayer => ({
    id,
    type: 'drawing',
    start: 'auto',
    shapes,
});

const overlay = (id: string): SlideLayer => ({
    id,
    type: 'image',
    start: 'manual',
    appear: 'fade',
    box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
    src: { kind: 'upload', url: 'https://x/o.webp' },
});

const slide = (layers?: SlideLayer[]): Slide => ({
    id: 'slide-0001',
    imageUrl: 'https://x/a.webp',
    ...(layers && { layers }),
});

describe('applyLayerAction', () => {
    it('layerAdd appends and layerRemove of the last layer deletes layers', () => {
        const added = applyLayerAction(slide(), {
            type: 'layerAdd',
            slideId: 'slide-0001',
            layer: drawing('layer-a1'),
        });

        expect(added.layers).toHaveLength(1);

        const removed = applyLayerAction(added, {
            type: 'layerRemove',
            slideId: 'slide-0001',
            layerId: 'layer-a1',
        });

        expect(removed).not.toHaveProperty('layers');
    });

    it('layerUpdate patches only the target and name "" deletes it', () => {
        const s = slide([
            { ...overlay('layer-o1'), name: 'Boss' },
            overlay('layer-o2'),
        ]);

        const renamed = applyLayerAction(s, {
            type: 'layerUpdate',
            slideId: 'slide-0001',
            layerId: 'layer-o1',
            patch: { name: '', start: 'auto', appear: 'zoom' },
        });

        expect(renamed.layers?.[0]).not.toHaveProperty('name');
        expect(renamed.layers?.[0]).toMatchObject({
            start: 'auto',
            appear: 'zoom',
        });
        expect(renamed.layers?.[1]).toBe(s.layers?.[1]);
    });

    it('unknown ids are no-ops', () => {
        const s = slide([drawing('layer-a1', [shape('s1')])]);

        expect(
            applyLayerAction(s, {
                type: 'shapeUpdate',
                slideId: 'slide-0001',
                layerId: 'layer-a1',
                shapeId: 'nope',
                patch: { color: 'ember' },
            })
        ).toBe(s);
        expect(
            applyLayerAction(s, {
                type: 'layerRemove',
                slideId: 'slide-0001',
                layerId: 'nope',
            })
        ).toBe(s);
    });

    it('shape add, update and remove', () => {
        let s = slide([drawing('layer-a1')]);

        s = applyLayerAction(s, {
            type: 'shapeAdd',
            slideId: 'slide-0001',
            layerId: 'layer-a1',
            shape: shape('s1'),
        });
        s = applyLayerAction(s, {
            type: 'shapeUpdate',
            slideId: 'slide-0001',
            layerId: 'layer-a1',
            shapeId: 's1',
            patch: { color: 'ember', box: { x: 0.5, y: 0.5, w: 0.1, h: 0.1 } },
        });

        const first = s.layers?.[0];

        expect(first?.type === 'drawing' && first.shapes[0]).toMatchObject({
            color: 'ember',
            box: { x: 0.5 },
        });

        s = applyLayerAction(s, {
            type: 'shapeRemove',
            slideId: 'slide-0001',
            layerId: 'layer-a1',
            shapeId: 's1',
        });

        const after = s.layers?.[0];

        expect(after?.type === 'drawing' && after.shapes).toEqual([]);
    });
});

describe('moveLayerInBucket', () => {
    const layers = [overlay('o1'), overlay('o2'), drawing('d1'), drawing('d2')];

    it('keeps overlays below drawings whatever the index', () => {
        const out = moveLayerInBucket(layers, 'o1', 99).map((l) => l.id);

        expect(out).toEqual(['o2', 'o1', 'd1', 'd2']);
        expect(moveLayerInBucket(layers, 'd2', -5).map((l) => l.id)).toEqual([
            'o1',
            'o2',
            'd2',
            'd1',
        ]);
    });

    it('returns the same array when nothing moves or the id is unknown', () => {
        expect(moveLayerInBucket(layers, 'o1', 0)).toBe(layers);
        expect(moveLayerInBucket(layers, 'x', 0)).toBe(layers);
    });
});

describe('duplicateLayer', () => {
    it('gets new layer and shape ids with equal content', () => {
        const copy = duplicateLayer(drawing('layer-a1', [shape('s1')]));

        expect(copy.id).not.toBe('layer-a1');
        expect(copy.type === 'drawing' && copy.shapes[0].id).not.toBe('s1');
        expect(copy.type === 'drawing' && copy.shapes[0].kind).toBe('rect');
    });
});

describe('withPreview', () => {
    const layers = [drawing('d1', [shape('s1'), shape('s2')]), overlay('o1')];

    it('null returns the same array', () => {
        expect(withPreview(layers, null)).toBe(layers);
    });

    it('shape into an existing layer and into a new temporary layer', () => {
        const into = withPreview(layers, {
            kind: 'shape',
            layerId: 'd1',
            shape: shape('s3'),
        });

        expect(into[0].type === 'drawing' && into[0].shapes).toHaveLength(3);

        const fresh = withPreview(layers, {
            kind: 'shape',
            layerId: null,
            shape: shape('s3'),
        });

        expect(fresh).toHaveLength(3);
        expect(fresh[2].type).toBe('drawing');
    });

    it('moveShape replaces by id, moveBox replaces the box, erase drops shapes', () => {
        const moved = withPreview(layers, {
            kind: 'moveShape',
            layerId: 'd1',
            shape: shape('s2', {
                box: { x: 0.9, y: 0.9, w: 0.05, h: 0.05 },
            } as Partial<DrawShape>),
        });

        expect(moved[0].type === 'drawing' && moved[0].shapes[1]).toMatchObject(
            { box: { x: 0.9 } }
        );

        const box = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 };

        expect(
            withPreview(layers, { kind: 'moveBox', layerId: 'o1', box })[1]
        ).toMatchObject({ box });

        const erased = withPreview(layers, {
            kind: 'erase',
            layerId: 'd1',
            shapeIds: ['s1'],
        });

        expect(
            erased[0].type === 'drawing' && erased[0].shapes.map((s) => s.id)
        ).toEqual(['s2']);
    });
});

describe('zone layers', () => {
    const zone = { shape: 'rect', box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } } as const;

    const moved = { shape: 'rect', box: { x: 0.5, y: 0.5, w: 0.2, h: 0.2 } } as const;

    const effect: SlideLayer = {
        id: 'layer-fx1',
        type: 'effect',
        start: 'auto',
        kind: 'rain',
        intensity: 2,
        zone,
    };

    const reveal: SlideLayer = {
        id: 'layer-rv1',
        type: 'reveal',
        start: 'auto',
        zone,
        cover: 'dark',
    };

    it('withPreview moveZone replaces the zone of effect and reveal only', () => {
        const layers = [effect, reveal, drawing('layer-d1')];

        const out = withPreview(layers, { kind: 'moveZone', layerId: 'layer-fx1', zone: moved });

        expect(out[0]).toMatchObject({ zone: moved });
        expect(out[1]).toBe(reveal);

        const onDrawing = withPreview(layers, { kind: 'moveZone', layerId: 'layer-d1', zone: moved });

        expect(onDrawing[2]).toBe(layers[2]);
    });

    it('layerUpdate applies zone on a reveal and ignores appear', () => {
        const s = applyLayerAction(slide([reveal]), {
            type: 'layerUpdate',
            slideId: 'slide-0001',
            layerId: 'layer-rv1',
            patch: { zone: moved, appear: 'zoom' },
        });

        expect(s.layers?.[0]).toMatchObject({ zone: moved });
        expect(s.layers?.[0]).not.toHaveProperty('appear');
    });

    it('duplicateLayer gives an effect a new id', () => {
        const copy = duplicateLayer(effect);

        expect(copy.id).not.toBe(effect.id);
        expect(copy).toMatchObject({ kind: 'rain', zone });
    });
});
