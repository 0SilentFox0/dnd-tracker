import { describe, expect, it } from 'vitest';

import {
    editAction,
    eraseAlong,
    type Gesture,
    inkCommit,
    inkShape,
    selectionFrame,
    startEdit,
    toolBlocked,
} from '../layer-gestures';

import { layerBudget } from '@/lib/utils/show/layers/budget';
import type { Slide } from '@/types/show';
import type { DrawShape, SlideLayer } from '@/types/show-layers';

const style = { color: 'gold', width: 'm' } as const;

const ink = (
    tool: 'pen' | 'line' | 'arrow' | 'rect' | 'ellipse',
    pts: number[],
    square = false
): Extract<Gesture, { kind: 'ink' }> => ({
    kind: 'ink',
    tool,
    id: 's1',
    pts,
    square,
    chained: false,
});

const rect = (id: string, x: number): DrawShape => ({
    id,
    kind: 'rect',
    color: 'gold',
    width: 'm',
    box: { x, y: 0.4, w: 0.1, h: 0.1 },
});

const drawing = (id: string, shapes: DrawShape[]): SlideLayer => ({
    id,
    type: 'drawing',
    start: 'auto',
    shapes,
});

describe('inkShape', () => {
    it('a line is the two clicked points', () => {
        expect(inkShape(ink('line', [0.1, 0.2, 0.6, 0.7]), style, 2, true)).toEqual({
            id: 's1',
            color: 'gold',
            width: 'm',
            kind: 'line',
            pts: [0.1, 0.2, 0.6, 0.7],
        });
    });

    it('a zero-length line is dropped', () => {
        expect(inkShape(ink('line', [0.1, 0.2, 0.1, 0.2]), style, 2, true)).toBeNull();
    });

    it('Shift makes a pixel square on a 2:1 image', () => {
        const shape = inkShape(ink('rect', [0.1, 0.1, 0.3, 0.15], true), style, 2, true);

        expect(shape?.kind === 'rect' && shape.box).toMatchObject({
            x: 0.1,
            y: 0.1,
            w: 0.2,
            h: 0.4,
        });
    });

    it('a drag up-left anchors at the start point', () => {
        const shape = inkShape(ink('ellipse', [0.5, 0.5, 0.3, 0.2]), style, 2, true);

        expect(shape?.kind === 'ellipse' && shape.box).toEqual({
            x: 0.3,
            y: 0.2,
            w: 0.2,
            h: 0.3,
        });
    });

    it('a pen stroke needs two points', () => {
        expect(inkShape(ink('pen', [0.1, 0.1]), style, 2, true)).toBeNull();
    });
});

describe('inkCommit', () => {
    const slide: Slide = { id: 'sl', imageUrl: '/a.png' };

    const shape = inkShape(ink('line', [0, 0, 0.5, 0.5]), style, 2, true) as DrawShape;

    it('creates a drawing layer and selects it when none is selected', () => {
        const c = inkCommit(shape, {
            slideId: 'sl',
            budget: layerBudget(slide),
            drawLayerId: null,
        });

        expect(c.ok && c.actions).toHaveLength(1);
        expect(c.ok && c.actions[0].type).toBe('layerAdd');
        expect(c.ok && c.select?.layerId).toBeTruthy();
    });

    it('adds into the selected drawing layer', () => {
        const withLayer = { ...slide, layers: [drawing('l1', [])] };

        const c = inkCommit(shape, {
            slideId: 'sl',
            budget: layerBudget(withLayer),
            drawLayerId: 'l1',
        });

        expect(c.ok && c.actions[0]).toMatchObject({
            type: 'shapeAdd',
            layerId: 'l1',
        });
    });

    it('refuses when the points budget is exhausted', () => {
        const full: Slide = {
            ...slide,
            layers: [
                {
                    id: 'l1',
                    type: 'drawing',
                    start: 'auto',
                    shapes: Array.from({ length: 20 }, (_, i) => ({
                        id: `s${i}`,
                        kind: 'stroke' as const,
                        color: 'gold' as const,
                        width: 'm' as const,
                        pts: new Array(400).fill(0.5),
                    })),
                },
            ],
        };

        const c = inkCommit(shape, {
            slideId: 'sl',
            budget: layerBudget(full),
            drawLayerId: 'l1',
        });

        expect(c).toEqual({ ok: false, reason: 'points' });
    });
});

describe('inkCommit byte budget', () => {
    it('refuses a stroke that would push the layers over the byte cap', () => {
        const realistic = (id: string, n: number): DrawShape => ({
            id,
            kind: 'stroke',
            color: 'gold',
            width: 'm',
            pts: Array.from({ length: n * 2 }, (_, i) =>
                Number((0.1234 + (i % 9) * 0.0111).toFixed(4))
            ),
        });

        const slide: Slide = {
            id: 'sl',
            imageUrl: '/a.png',
            layers: [
                drawing(
                    'l1',
                    Array.from({ length: 6 }, (_, i) => realistic(`s${i}`, 510))
                ),
                ...[1, 2].map(
                    (n): SlideLayer => ({
                        id: `img${n}`,
                        type: 'image',
                        start: 'auto',
                        src: { kind: 'upload', url: `/o${'a'.repeat(1990)}.png` },
                        box: { x: 0.1, y: 0.1, w: 0.3, h: 0.4 },
                        appear: 'none',
                    })
                ),
            ],
        };

        const bytes = layerBudget(slide).bytes;

        expect(bytes).toBeGreaterThan(40000);
        expect(bytes).toBeLessThan(49152);

        const c = inkCommit(realistic('new', 512), {
            slideId: 'sl',
            budget: layerBudget(slide),
            drawLayerId: 'l1',
        });

        expect(c).toEqual({ ok: false, reason: 'bytes' });
    });
});

describe('eraseAlong', () => {
    it('collects both shapes crossed by one path', () => {
        const layers = [drawing('l1', [rect('a', 0.1), rect('b', 0.6)])];

        const hits = eraseAlong(
            layers,
            { from: [0, 0.45], to: [1, 0.45] },
            { aspect: 2, tol: 0.01 }
        );

        expect(new Set(hits.map((h) => h.shapeId))).toEqual(new Set(['a', 'b']));
    });
});

describe('edit gestures', () => {
    it('moving a rect produces one shapeUpdate with the new box', () => {
        const layers = [drawing('l1', [rect('a', 0.1)])];

        const g = startEdit(layers, { layerId: 'l1', shapeId: 'a' }, {
            handle: null,
            origin: [0.15, 0.45],
            aspect: 2,
        });

        if (g?.kind !== 'edit') throw new Error('no gesture');

        g.to = [0.25, 0.45];

        expect(editAction(g, 'sl')).toMatchObject({
            type: 'shapeUpdate',
            patch: { box: { x: 0.2, y: 0.4 } },
        });
    });

    it('moving an overlay produces layerUpdate with the box', () => {
        const layers: SlideLayer[] = [
            {
                id: 'o1',
                type: 'image',
                start: 'auto',
                src: { kind: 'upload', url: '/x.png' },
                box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
                appear: 'none',
            },
        ];

        const g = startEdit(layers, { layerId: 'o1' }, {
            handle: null,
            origin: [0.2, 0.2],
            aspect: 2,
        });

        if (g?.kind !== 'edit') throw new Error('no gesture');

        g.to = [0.3, 0.2];

        expect(editAction(g, 'sl')).toMatchObject({
            type: 'layerUpdate',
            layerId: 'o1',
            patch: { box: { x: 0.2, y: 0.1 } },
        });
    });
});

describe('selectionFrame and toolBlocked', () => {
    it('rect gets 4 corner handles, line gets 2 endpoint handles', () => {
        const line: DrawShape = {
            id: 'ln',
            kind: 'line',
            color: 'gold',
            width: 'm',
            pts: [0.1, 0.1, 0.5, 0.5],
        };

        const layers = [drawing('l1', [rect('a', 0.1), line])];

        const view = { aspect: 2, preview: null };

        expect(
            selectionFrame(layers, { layerId: 'l1', shapeId: 'a' }, view)
                ?.handles
        ).toHaveLength(4);
        expect(
            selectionFrame(layers, { layerId: 'l1', shapeId: 'ln' }, view)
                ?.handles.map((h) => h.id)
        ).toEqual(['p0', 'p1']);
        expect(selectionFrame(layers, null, view)).toBeNull();
    });

    it('blocks overlay and draw tools only when no layer can be added', () => {
        const full = { canAddLayer: false } as ReturnType<typeof layerBudget>;

        expect(toolBlocked('overlay', full, true)).toBe(true);
        expect(toolBlocked('pen', full, false)).toBe(true);
        expect(toolBlocked('pen', full, true)).toBe(false);
        expect(toolBlocked('eraser', full, false)).toBe(false);
        expect(toolBlocked('pen', null, false)).toBe(false);
    });
});
