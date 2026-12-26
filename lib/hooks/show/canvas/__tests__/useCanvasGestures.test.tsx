// @vitest-environment happy-dom
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    cancel,
    click,
    doubleClick,
    down,
    drag,
    drawing,
    type Harness,
    move,
    overlay,
    rect,
    reveal,
    setup,
    slideOf,
    up,
    type XY,
} from './gesture-harness';

import type { CanvasToolId } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/media/show';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

const shapesOf = (layer: SlideLayer | undefined) => (layer?.type === 'drawing' ? layer.shapes : []);

describe('useCanvasGestures: ink', () => {
    it('pen: the stroke is previewed raw, then committed simplified into a new selected layer', () => {
        const h = setup(slideOf(), { tool: 'pen' });

        down(h, [100, 100]);
        expect(h.now().preview).toBeNull();

        move(h, [200, 100]);
        move(h, [200, 100]);
        move(h, [300, 100]);
        expect(h.now().preview).toMatchObject({ kind: 'shape', layerId: null, shape: { kind: 'stroke', pts: [0.1, 0.2, 0.1, 0.2, 0.2, 0.2, 0.3, 0.2] } });
        expect(h.actions).toEqual([]);

        up(h, [300, 200]);

        const [layer] = h.layers();

        expect(shapesOf(layer)).toMatchObject([{ kind: 'stroke', color: 'gold', width: 'm', pts: [0.1, 0.2, 0.3, 0.2, 0.3, 0.4] }]);
        expect(h.now().tools.selection).toEqual({ layerId: layer.id });
        expect(h.now().preview).toBeNull();
        expect(h.historySize()).toBe(1);
        expect(h.layers()).toEqual([]);
    });

    it('pen: a click leaves a dot', () => {
        const h = setup(slideOf(), { tool: 'pen' });

        click(h, [100, 100]);

        expect(shapesOf(h.layers()[0])).toMatchObject([{ kind: 'stroke', pts: [0.1, 0.2, 0.1, 0.2] }]);
    });

    it('draws into the selected drawing and keeps the selection', () => {
        const h = setup(slideOf(drawing('d1', rect('r1', 0.2))), { tool: 'pen' });

        act(() => h.now().tools.select({ layerId: 'd1' }));
        down(h, [600, 100]);
        move(h, [700, 200]);
        expect(h.now().preview).toMatchObject({ kind: 'shape', layerId: 'd1' });
        up(h, [700, 200]);

        expect(h.layers()).toHaveLength(1);
        expect(shapesOf(h.layers()[0])).toHaveLength(2);
        expect(h.now().tools.selection).toEqual({ layerId: 'd1' });
        expect(h.historySize()).toBe(1);
    });

    it('rect: a click adds nothing, a drag adds a box, the last event decides about Shift', () => {
        const h = setup(slideOf(), { tool: 'rect' });

        click(h, [100, 100]);
        expect(h.actions).toEqual([]);

        drag(h, [
            [300, 300],
            [200, 200],
            [100, 200],
        ]);
        expect(shapesOf(h.layers()[0])).toMatchObject([{ kind: 'rect', box: { x: 0.1, y: 0.4, w: 0.2, h: 0.2 } }]);

        down(h, [500, 100]);
        move(h, [600, 130]);
        up(h, [600, 130], { shift: true });

        const box = shapesOf(h.layers()[0])[1];

        expect(box?.kind === 'rect' && box.box.w * 2).toBeCloseTo(box?.kind === 'rect' ? box.box.h : -1, 4);
        expect(h.historySize()).toBe(2);
    });

    it('a jitter of 3 px is still a click', () => {
        const h = setup(slideOf(), { tool: 'ellipse' });

        drag(h, [
            [100, 100],
            [103, 100],
        ]);

        expect(h.actions).toEqual([]);
        expect(h.now().preview).toBeNull();
    });

    it('line: drag commits at once', () => {
        const h = setup(slideOf(), { tool: 'line' });

        drag(h, [
            [100, 100],
            [600, 300],
        ]);

        expect(shapesOf(h.layers()[0])).toMatchObject([{ kind: 'line', pts: [0.1, 0.2, 0.6, 0.6] }]);
    });

    it('line by two clicks: the end follows the pointer between them', () => {
        const h = setup(slideOf(), { tool: 'arrow' });

        move(h, [50, 50]);
        expect(h.now().preview).toBeNull();

        click(h, [100, 100]);
        expect(h.now().preview).toBeNull();

        move(h, [400, 200]);
        expect(h.now().preview).toMatchObject({ kind: 'shape', layerId: null, shape: { kind: 'arrow', pts: [0.1, 0.2, 0.4, 0.4] } });
        expect(h.actions).toEqual([]);

        click(h, [600, 300]);
        expect(shapesOf(h.layers()[0])).toMatchObject([{ kind: 'arrow', pts: [0.1, 0.2, 0.6, 0.6] }]);
        expect(h.now().preview).toBeNull();

        move(h, [700, 100]);
        expect(h.now().preview).toBeNull();
        expect(h.historySize()).toBe(1);
    });

    it('line: a second click on the same point drops the start', () => {
        const h = setup(slideOf(), { tool: 'line' });

        click(h, [100, 100]);
        click(h, [100, 100]);
        move(h, [400, 200]);

        expect(h.actions).toEqual([]);
        expect(h.now().preview).toBeNull();
    });

    it('line: reset and another slide forget the first click', () => {
        const h = setup(slideOf(), { tool: 'line' });

        click(h, [100, 100]);
        move(h, [400, 200]);
        act(() => h.now().gestures.reset());
        expect(h.now().preview).toBeNull();
        move(h, [500, 200]);
        expect(h.now().preview).toBeNull();

        click(h, [100, 100]);
        act(() => h.now().goTo(1));
        move(h, [500, 200]);
        expect(h.now().preview).toBeNull();
        click(h, [600, 300]);
        expect(h.actions).toEqual([]);
    });

    it('a full budget refuses the stroke, a full slide refuses the gesture', () => {
        const heavy = drawing(
            'hv',
            ...Array.from({ length: 10 }, (_, i) => ({
                id: `h${i}`,
                kind: 'stroke' as const,
                color: 'gold' as const,
                width: 'm' as const,
                pts: Array.from({ length: 800 }, (_, j) => (j % 2 ? 0.1 : 0.2)),
            }))
        );

        const points = setup(slideOf(heavy), { tool: 'pen' });

        drag(points, [
            [100, 100],
            [300, 200],
        ]);
        expect(points.notify.mock.calls).toEqual([['points']]);
        expect(points.actions).toEqual([]);
        expect(points.now().undo.canUndo).toBe(false);

        const layers = setup(slideOf(...Array.from({ length: 24 }, (_, i) => overlay(`o${i}`))), { tool: 'pen' });

        drag(layers, [
            [100, 100],
            [300, 200],
        ]);
        expect(layers.notify.mock.calls).toEqual([['layers']]);
        expect(layers.now().preview).toBeNull();
        expect(layers.actions).toEqual([]);
    });
});

describe('useCanvasGestures: eraser', () => {
    const slide = slideOf(drawing('d1', rect('r1', 0.2), rect('r2', 0.6)), overlay('o1'), drawing('d2', rect('r3', 0.4)));

    it('collects every crossed shape once and removes them in one step', () => {
        const h = setup(slide, { tool: 'eraser', hidden: ['d2'] });

        down(h, [100, 150]);
        move(h, [300, 150]);
        expect(h.now().preview).toEqual({ kind: 'erase', layerId: 'd1', shapeIds: ['r1'] });

        move(h, [100, 150]);
        move(h, [900, 150]);
        up(h, [900, 150]);

        expect(h.actions).toEqual(['r1', 'r2'].map((shapeId) => ({ type: 'shapeRemove', slideId: 'sl', layerId: 'd1', shapeId })));
        expect(h.layers().map((l) => l.id)).toEqual(['d1', 'o1', 'd2']);
        expect(h.now().preview).toBeNull();
        expect(h.historySize()).toBe(1);
        expect(h.now().slide).toEqual(slide);
    });

    it('a click erases what is under it, a click beside leaves no history', () => {
        const h = setup(slide, { tool: 'eraser' });

        click(h, [50, 450]);
        expect(h.now().undo.canUndo).toBe(false);

        click(h, [200, 150]);
        expect(shapesOf(h.layers()[0]).map((s) => s.id)).toEqual(['r2']);
        expect(h.historySize()).toBe(1);
    });
});

describe('useCanvasGestures: select, move, resize', () => {
    it('a click selects, a click on nothing deselects and starts no gesture', () => {
        const h = setup(slideOf(drawing('d1', rect('r1', 0.2))));

        click(h, [200, 150]);
        expect(h.now().tools.selection).toEqual({ layerId: 'd1', shapeId: 'r1' });

        down(h, [900, 450]);
        expect(h.now().tools.selection).toBeNull();
        move(h, [100, 100]);
        expect(h.now().preview).toBeNull();
        up(h, [100, 100]);
        expect(h.actions).toEqual([]);
    });

    it.each([
        ['shape', slideOf(drawing('d1', rect('r1', 0.2))), 'moveShape', { type: 'shapeUpdate', shapeId: 'r1', patch: { box: { x: 0.3, y: 0.3, w: 0.2, h: 0.2 } } }],
        ['overlay', slideOf(overlay('o1')), 'moveBox', { type: 'layerUpdate', layerId: 'o1', patch: { box: { x: 0.2, y: 0.2, w: 0.3, h: 0.4 } } }],
        ['zone', slideOf(reveal), 'moveZone', { type: 'layerUpdate', layerId: 'rv', patch: { zone: { shape: 'rect', box: { x: 0.2, y: 0.2, w: 0.4, h: 0.4 } } } }],
    ])('moves a %s in one step and undoes it', (_, slide, kind, action) => {
        const h = setup(slide);

        down(h, [200, 150]);
        move(h, [202, 150]);
        expect(h.now().preview).toBeNull();

        move(h, [260, 160]);
        expect(h.now().preview).toMatchObject({ kind });

        up(h, [300, 200]);
        expect(h.actions).toMatchObject([action]);
        expect(h.now().preview).toBeNull();
        expect(h.historySize()).toBe(1);
        expect(h.now().slide).toEqual(slide);
    });

    it('coming back to the start changes nothing', () => {
        const h = setup(slideOf(overlay('o1')));

        drag(h, [
            [200, 150],
            [400, 200],
            [200, 150],
        ]);

        expect(h.actions).toEqual([]);
        expect(h.now().tools.selection).toEqual({ layerId: 'o1' });
        expect(h.now().undo.canUndo).toBe(false);
    });

    it('a handle resizes the selection even off the layer, Shift keeps it square on screen', () => {
        const h = setup(slideOf(reveal, overlay('o1')));

        act(() => h.now().tools.select({ layerId: 'rv' }));
        drag(
            h,
            [
                [500, 250],
                [600, 260],
                [700, 300],
            ],
            { handle: 'se' }
        );
        expect(h.actions).toMatchObject([{ type: 'layerUpdate', layerId: 'rv', patch: { zone: { box: { x: 0.1, y: 0.1, w: 0.6, h: 0.5 } } } }]);
        expect(h.now().tools.selection).toEqual({ layerId: 'rv' });

        drag(
            h,
            [
                [700, 300],
                [500, 300],
            ],
            { handle: 'se', shift: true }
        );

        const last = h.actions[1];

        const zone = last.type === 'layerUpdate' ? last.patch.zone : undefined;

        expect(zone && zone.shape !== 'poly' && zone.box.w * 2).toBeCloseTo(zone && zone.shape !== 'poly' ? zone.box.h : -1, 4);
        expect(h.historySize()).toBe(2);
    });

    it('a hidden layer is not picked', () => {
        const h = setup(slideOf(overlay('o1'), reveal), { hidden: ['rv'] });

        click(h, [200, 150]);

        expect(h.now().tools.selection).toEqual({ layerId: 'o1' });
    });
});

describe('useCanvasGestures: text', () => {
    const label: DrawShape = { id: 't1', kind: 'text', color: 'gold', width: 'm', size: 'm', at: [0.5, 0.5], text: 'Hi' };

    it('opens an empty draft where the pointer went down', () => {
        const h = setup(slideOf(), { tool: 'text' });

        drag(h, [
            [500, 250],
            [700, 300],
        ]);

        expect(h.now().text).toEqual({ at: [0.5, 0.5], value: '' });
        expect(h.now().preview).toBeNull();
        expect(h.actions).toEqual([]);
    });

    it('a double click opens a label, but not another shape and not with another tool', () => {
        const h = setup(slideOf(drawing('d1', label, rect('r1', 0.1))));

        doubleClick(h, [150, 150]);
        expect(h.now().text).toBeNull();

        h.tool('pen');
        doubleClick(h, [505, 255]);
        expect(h.now().text).toBeNull();

        h.tool('select');
        doubleClick(h, [505, 255]);
        expect(h.now().text).toEqual({ at: [0.5, 0.5], shapeId: 't1', layerId: 'd1', value: 'Hi' });
    });
});

describe('useCanvasGestures: zones', () => {
    it('an effect zone is drawn as a draft and handed to the picker', () => {
        const h = setup(slideOf(), { tool: 'zoneEffect' });

        down(h, [100, 100]);
        move(h, [102, 100]);
        expect(h.now().zones.draft).toBeNull();

        move(h, [300, 200], { shift: true });
        expect(h.now().zones.draft).toEqual({ kind: 'drag', shape: 'rect', from: [0.1, 0.2], to: [0.3, 0.4], square: true });
        expect(h.now().preview).toBeNull();

        up(h, [300, 200]);
        expect(h.now().zones.draft).toBeNull();
        expect(h.now().zones.picker).toMatchObject({ zone: { shape: 'rect', box: { x: 0.1, y: 0.2, w: 0.2, h: 0.2 } } });
        expect(h.now().zones.picker?.at[0]).toBeCloseTo(0.2, 6);
        expect(h.added).not.toHaveBeenCalled();
    });

    it('a click with the effect tool means the whole slide', () => {
        const h = setup(slideOf(), { tool: 'zoneEffect' });

        click(h, [300, 200]);

        expect(h.now().zones.picker).toEqual({ at: [0.3, 0.4] });
    });

    it('a hidden zone is added at once, a click adds nothing', () => {
        const h = setup(slideOf(), { tool: 'zoneReveal' });

        click(h, [300, 200]);
        expect(h.added).not.toHaveBeenCalled();

        act(() => h.now().zones.setShape('ellipse'));
        drag(h, [
            [100, 100],
            [300, 200],
        ]);

        expect(h.added.mock.calls).toMatchObject([[{ type: 'reveal', cover: 'dark', zone: { shape: 'ellipse', box: { x: 0.1, y: 0.2, w: 0.2, h: 0.2 } } }]]);
        expect(h.now().zones.picker).toBeNull();
        expect(h.now().undo.canUndo).toBe(false);
    });

    const poly = (h: Harness, ...points: XY[]) => {
        act(() => h.now().zones.setShape('poly'));
        for (const p of points) click(h, p);
    };

    it('polygon: clicks add points, the cursor follows, a click near the first closes', () => {
        const h = setup(slideOf(), { tool: 'zoneReveal' });

        poly(h, [100, 100], [500, 100]);
        expect(h.now().zones.draft).toEqual({ kind: 'poly', pts: [0.1, 0.2, 0.5, 0.2], cursor: null });

        move(h, [300, 400]);
        expect(h.now().zones.draft).toMatchObject({ cursor: [0.3, 0.8] });
        expect(h.now().preview).toBeNull();

        click(h, [500, 400]);
        click(h, [109, 100]);

        expect(h.added.mock.calls).toMatchObject([[{ type: 'reveal', zone: { shape: 'poly', pts: [0.1, 0.2, 0.5, 0.2, 0.5, 0.8] } }]]);
        expect(h.now().zones.draft).toBeNull();
    });

    it('polygon: a dragged click puts the point at the release', () => {
        const h = setup(slideOf(), { tool: 'zoneReveal' });

        act(() => h.now().zones.setShape('poly'));
        drag(h, [
            [100, 100],
            [200, 200],
        ]);

        expect(h.now().zones.draft).toEqual({ kind: 'poly', pts: [0.2, 0.4], cursor: null });
    });

    it('polygon: a double click and closePoly close three points and drop two', () => {
        const h = setup(slideOf(), { tool: 'zoneEffect' });

        poly(h, [100, 100], [500, 100], [500, 400]);
        doubleClick(h, [500, 400]);
        expect(h.now().zones.picker).toMatchObject({ zone: { shape: 'poly' } });
        expect(h.now().zones.draft).toBeNull();

        act(() => h.now().zones.openPicker(null));
        poly(h, [100, 100], [500, 100]);
        act(() => h.now().gestures.closePoly());
        expect(h.now().zones.picker).toBeNull();
        expect(h.now().zones.draft).toBeNull();
    });

    it('closePoly does nothing with another tool', () => {
        const h = setup(slideOf(), { tool: 'zoneReveal' });

        poly(h, [100, 100], [500, 100], [500, 400]);
        h.tool('pen');
        act(() => h.now().gestures.closePoly());

        expect(h.added).not.toHaveBeenCalled();
        expect(h.now().zones.draft).not.toBeNull();
    });
});

describe('useCanvasGestures: interrupted gestures', () => {
    const cases: [CanvasToolId, Slide][] = [
        ['pen', slideOf()],
        ['rect', slideOf()],
        ['eraser', slideOf(drawing('d1', rect('r1', 0.2)))],
        ['select', slideOf(overlay('o1'))],
        ['text', slideOf()],
        ['zoneReveal', slideOf()],
    ];

    it.each(cases)('%s: a cancelled pointer commits nothing and clears the preview', (tool, slide) => {
        const h = setup(slide, { tool });

        down(h, [150, 150]);
        move(h, [300, 200]);
        cancel(h, [300, 200]);

        expect(h.now().preview).toBeNull();
        expect(h.now().text).toBeNull();
        expect(h.actions).toEqual([]);
        expect(h.added).not.toHaveBeenCalled();

        up(h, [400, 300]);
        expect(h.actions).toEqual([]);
    });

    it.each(cases)('%s: reset drops the gesture, the later release commits nothing', (tool, slide) => {
        const h = setup(slide, { tool });

        down(h, [150, 150]);
        move(h, [300, 200]);
        act(() => h.now().gestures.reset());
        expect(h.now().preview).toBeNull();

        move(h, [400, 300]);
        up(h, [400, 300]);
        expect(h.now().preview).toBeNull();
        expect(h.now().text).toBeNull();
        expect(h.actions).toEqual([]);
        expect(h.added).not.toHaveBeenCalled();
    });

    it.each(cases)('%s: unmounting in the middle commits nothing', (tool, slide) => {
        const h = setup(slide, { tool });

        down(h, [150, 150]);
        move(h, [300, 200]);
        h.unmount();

        expect(h.actions).toEqual([]);
        expect(h.added).not.toHaveBeenCalled();
    });

    it('a second finger does not touch the gesture of the first', () => {
        const h = setup(slideOf(), { tool: 'rect' });

        down(h, [100, 100]);
        move(h, [200, 200]);
        down(h, [800, 400], { id: 2 });
        move(h, [900, 450], { id: 2 });
        up(h, [900, 450], { id: 2 });
        expect(h.actions).toEqual([]);

        move(h, [300, 300]);
        up(h, [300, 300]);
        expect(shapesOf(h.layers()[0])).toMatchObject([{ box: { x: 0.1, y: 0.2, w: 0.2, h: 0.4 } }]);
        expect(h.historySize()).toBe(1);
    });

    it('a pointer that lost its capture gives way to the next one', () => {
        const h = setup(slideOf(), { tool: 'rect' });

        down(h, [100, 100], { captured: false });
        move(h, [200, 200]);
        down(h, [500, 100], { id: 2 });
        expect(h.now().preview).toBeNull();

        move(h, [600, 200], { id: 2 });
        up(h, [600, 200], { id: 2 });
        up(h, [300, 300]);

        expect(h.layers()).toHaveLength(1);
        expect(shapesOf(h.layers()[0])).toMatchObject([{ box: { x: 0.5, y: 0.2, w: 0.1, h: 0.2 } }]);
    });

    it('nothing starts before the image is measured', () => {
        const h = setup(slideOf(overlay('o1')), { frame: null });

        drag(h, [
            [200, 150],
            [400, 200],
        ]);
        doubleClick(h, [200, 150]);
        act(() => h.now().gestures.closePoly());

        expect(h.now().tools.selection).toBeNull();
        expect(h.actions).toEqual([]);
    });
});
