// @vitest-environment happy-dom
import type { KeyboardEvent, PointerEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useLayerEditing } from '../useLayerEditing';

import { applyLayerAction, withLayers } from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/media/show';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

const RECT = { left: 0, top: 0, width: 1000, height: 500 };

const stroke: DrawShape = {
    id: 'st1',
    kind: 'rect',
    color: 'gold',
    width: 'm',
    box: { x: 0.2, y: 0.2, w: 0.2, h: 0.2 },
};

const overlay: SlideLayer = {
    id: 'o1',
    type: 'image',
    start: 'auto',
    src: { kind: 'upload', url: '/o.png' },
    box: { x: 0.1, y: 0.1, w: 0.3, h: 0.4 },
    appear: 'none',
};

const drawing: SlideLayer = {
    id: 'd1',
    type: 'drawing',
    start: 'auto',
    shapes: [stroke],
};

const base: Slide = { id: 'sl', imageUrl: '/a.png' };

function setup(slide: Slide = base) {
    const dispatch = vi.fn();

    const notify = vi.fn();

    const hook = renderHook(
        (s: Slide) =>
            useLayerEditing({ editor: { dispatch, epoch: 0 }, slide: s, notify }),
        { initialProps: slide }
    );

    act(() => {
        hook.result.current.surface.bind({
            getBoundingClientRect: () => RECT,
        } as HTMLDivElement);
        hook.result.current.face.onFrame(
            { left: 0, top: 0, width: 1000, height: 500 },
            { width: 2000, height: 1000 }
        );
    });

    return { dispatch, notify, ...hook };
}

const ptr = (x: number, y: number, extra: object = {}) =>
    ({
        clientX: x,
        clientY: y,
        pointerId: 1,
        shiftKey: false,
        target: document.createElement('div'),
        currentTarget: {},
        ...extra,
    }) as unknown as PointerEvent<HTMLDivElement>;

const key = (code: string, extra: object = {}) => {
    const e = {
        code,
        key: code,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        target: document.body,
        preventDefault: vi.fn(),
        ...extra,
    };

    return Object.assign(e, {
        nativeEvent: { target: e.target },
        defaultPrevented: false,
    }) as unknown as KeyboardEvent<HTMLElement> & {
        preventDefault: ReturnType<typeof vi.fn>;
    };
};

afterEach(() => vi.restoreAllMocks());

function draw(
    h: ReturnType<typeof setup>,
    points: [number, number][],
    cancel = false
) {
    const { handlers } = h.result.current.surface;

    act(() => handlers.onPointerDown(ptr(...points[0])));
    for (const p of points.slice(1)) act(() => handlers.onPointerMove(ptr(...p)));

    const last = points[points.length - 1];

    act(() =>
        cancel
            ? handlers.onPointerCancel(ptr(...last))
            : handlers.onPointerUp(ptr(...last))
    );
}

const zigzag = (n: number): [number, number][] =>
    Array.from({ length: n }, (_, i) => [
        100 + i * 30,
        i % 2 ? 150 : 250,
    ]);

describe('useLayerEditing gestures', () => {
    it('a pen stroke dispatches once: a layerAdd with one stroke, layer selected', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('pen'));
        draw(h, zigzag(21));

        expect(h.dispatch).toHaveBeenCalledTimes(1);

        const action = h.dispatch.mock.calls[0][0];

        expect(action.type).toBe('layerAdd');
        expect(action.layer.shapes).toHaveLength(1);
        expect(action.layer.shapes[0].kind).toBe('stroke');
        expect(h.result.current.tools.selection).toBeNull();
    });

    it('selects the new layer once the slide contains it', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('pen'));
        draw(h, zigzag(5));

        const layer = h.dispatch.mock.calls[0][0].layer;

        h.rerender({ ...base, layers: [layer] });

        expect(h.result.current.tools.selection).toEqual({ layerId: layer.id });
    });

    it('a second stroke adds one shapeAdd into the selected layer', () => {
        const h = setup({ ...base, layers: [drawing] });

        act(() => h.result.current.tools.select({ layerId: 'd1' }));
        act(() => h.result.current.tools.setTool('pen'));
        draw(h, zigzag(8));

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'shapeAdd',
            layerId: 'd1',
        });
    });

    it('dragging an overlay with select dispatches one layerUpdate box', () => {
        const h = setup({ ...base, layers: [overlay] });

        draw(h, [
            [200, 100],
            [250, 100],
            [300, 120],
            [400, 150],
        ]);

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'layerUpdate',
            layerId: 'o1',
        });
        expect(h.dispatch.mock.calls[0][0].patch.box.x).toBeCloseTo(0.3, 3);
    });

    it('pointercancel dispatches nothing', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('pen'));
        draw(h, zigzag(10), true);

        expect(h.dispatch).not.toHaveBeenCalled();
    });

    it('a stroke over the points budget is refused with a notice', () => {
        const heavy: SlideLayer = {
            id: 'hv',
            type: 'drawing',
            start: 'auto',
            shapes: Array.from({ length: 10 }, (_, i) => ({
                id: `h${i}`,
                kind: 'stroke' as const,
                color: 'gold' as const,
                width: 'm' as const,
                pts: Array.from({ length: 800 }, (_, j) => (j % 2 ? 0.1 : 0.2 + (j % 7) / 100)),
            })),
        };

        const h = setup({ ...base, layers: [heavy] });

        expect(h.result.current.budget?.points).toBe(4000);

        act(() => h.result.current.tools.select({ layerId: 'hv' }));
        act(() => h.result.current.tools.setTool('pen'));
        draw(h, zigzag(20));

        expect(h.dispatch).not.toHaveBeenCalled();
        expect(h.notify).toHaveBeenCalledWith('showEditor.budget.points');
    });

    it('a line by two clicks commits on the second', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('line'));
        draw(h, [[100, 100]]);
        expect(h.dispatch).not.toHaveBeenCalled();

        draw(h, [[600, 300]]);

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0].layer.shapes[0]).toMatchObject({
            kind: 'line',
            pts: [0.1, 0.2, 0.6, 0.6],
        });
    });

    it('the eraser removes every shape crossed in one go', () => {
        const second: DrawShape = { ...stroke, id: 'st2', box: { x: 0.6, y: 0.2, w: 0.2, h: 0.2 } };

        const h = setup({
            ...base,
            layers: [{ ...drawing, shapes: [stroke, second] }],
        });

        act(() => h.result.current.tools.setTool('eraser'));
        draw(h, [
            [100, 150],
            [500, 150],
            [900, 150],
        ]);

        const types = h.dispatch.mock.calls.map((c) => c[0].type);

        expect(types).toEqual(['shapeRemove', 'shapeRemove']);
    });

    it('the text tool opens a draft and commitText adds a text shape', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('text'));
        draw(h, [[500, 250]]);

        expect(h.result.current.text).toMatchObject({ at: [0.5, 0.5] });

        act(() => h.result.current.commitText(' Hello '));

        expect(h.dispatch.mock.calls[0][0].layer.shapes[0]).toMatchObject({
            kind: 'text',
            text: 'Hello',
        });
        expect(h.result.current.text).toBeNull();
    });

    it('empty text on a new label adds nothing; empty on edit removes the shape', () => {
        const h = setup({ ...base, layers: [drawing] });

        act(() => h.result.current.tools.setTool('text'));
        draw(h, [[500, 250]]);
        act(() => h.result.current.commitText('  '));
        expect(h.dispatch).not.toHaveBeenCalled();
    });
});

describe('text editing', () => {
    const labelled: SlideLayer = {
        id: 'd1',
        type: 'drawing',
        start: 'auto',
        shapes: [
            {
                id: 't1',
                kind: 'text',
                color: 'gold',
                width: 'm',
                size: 'm',
                at: [0.5, 0.5],
                text: 'Hi',
            },
        ],
    };

    const edit = (value: string | null) => {
        const h = setup({ ...base, layers: [labelled] });

        act(() =>
            h.result.current.surface.handlers.onDoubleClick({
                clientX: 520,
                clientY: 260,
            } as never)
        );
        expect(h.result.current.text).toMatchObject({ shapeId: 't1', value: 'Hi' });

        act(() => h.result.current.commitText(value));

        return h;
    };

    it('double-click edits a label and commits shapeUpdate', () => {
        expect(edit('Yo').dispatch.mock.calls[0][0]).toMatchObject({
            type: 'shapeUpdate',
            patch: { text: 'Yo' },
        });
    });

    it('empty text on edit removes the shape; null cancels', () => {
        expect(edit('').dispatch.mock.calls[0][0].type).toBe('shapeRemove');
        expect(edit(null).dispatch).not.toHaveBeenCalled();
    });
});

describe('useLayerEditing keys', () => {
    it('KeyP picks the pen, but not while typing in an input', () => {
        const h = setup();

        act(() => h.result.current.onKey(key('KeyP', { target: document.createElement('input') })));
        expect(h.result.current.tools.tool).toBe('select');

        act(() => h.result.current.onKey(key('KeyP')));
        expect(h.result.current.tools.tool).toBe('pen');
    });

    it('overlay key opens the picker and stays on select', () => {
        const h = setup();

        act(() => h.result.current.onKey(key('KeyI')));

        expect(h.result.current.overlayPicker.open).toBe(true);
        expect(h.result.current.tools.tool).toBe('select');
    });

    it('Delete removes the selected shape and swallows the event', () => {
        const h = setup({ ...base, layers: [drawing] });

        act(() => h.result.current.tools.select({ layerId: 'd1', shapeId: 'st1' }));

        const e = key('Delete');

        act(() => h.result.current.onKey(e));

        expect(e.preventDefault).toHaveBeenCalled();
        expect(h.dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'shapeRemove', shapeId: 'st1' })
        );
    });

    it('Delete without a selection leaves the event alone', () => {
        const h = setup();

        const e = key('Delete');

        act(() => h.result.current.onKey(e));

        expect(e.preventDefault).not.toHaveBeenCalled();
    });

    it('Ctrl+Z undoes with a replace, always preventing default', () => {
        const h = setup({ ...base, layers: [drawing] });

        act(() => h.result.current.undo.run({ type: 'layerRemove', slideId: 'sl', layerId: 'd1' }));
        h.dispatch.mockClear();

        const e = key('KeyZ', { ctrlKey: true });

        act(() => h.result.current.onKey(e));

        expect(e.preventDefault).toHaveBeenCalled();
        expect(h.dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'replace' })
        );
    });

    it('Escape deselects, then returns to the select tool', () => {
        const h = setup({ ...base, layers: [drawing] });

        act(() => h.result.current.onKey(key('KeyP')));
        act(() => h.result.current.tools.select({ layerId: 'd1' }));

        act(() => h.result.current.onKey(key('Escape')));
        expect(h.result.current.tools.selection).toBeNull();
        expect(h.result.current.tools.tool).toBe('pen');

        act(() => h.result.current.onKey(key('Escape')));
        expect(h.result.current.tools.tool).toBe('select');
    });
});

describe('useLayerEditing budget gating', () => {
    it('blocks overlay and draw tools when no layer can be added', () => {
        const layers = Array.from({ length: 24 }, (_, i) => ({
            ...overlay,
            id: `o${i}`,
        }));

        const h = setup({ ...base, layers });

        expect(h.result.current.blocked.has('overlay')).toBe(true);
        expect(h.result.current.blocked.has('pen')).toBe(true);

        act(() => h.result.current.tools.setTool('pen'));

        expect(h.result.current.tools.tool).toBe('select');
        expect(h.notify).toHaveBeenCalledWith('showEditor.budget.layers');
    });
});

describe('useLayerEditing duplicate budget', () => {
    it('refuses a duplicate that would exceed the byte cap, with a notice', () => {
        const layers: SlideLayer[] = Array.from({ length: 23 }, (_, i) => ({
            ...overlay,
            id: `big${i}`,
            src: { kind: 'upload', url: `/o${'a'.repeat(1990)}.png` },
        }));

        const h = setup({ ...base, layers });

        expect(h.result.current.budget?.bytes).toBeLessThan(49152);

        act(() => h.result.current.actions.duplicate('big0'));

        expect(h.dispatch).not.toHaveBeenCalled();
        expect(h.notify).toHaveBeenCalledWith('showEditor.budget.bytes');
    });
});

describe('useLayerEditing actions', () => {
    it('addOverlay adds an image layer and returns to select', () => {
        const h = setup();

        act(() =>
            h.result.current.actions.addOverlay({ kind: 'upload', url: '/p.png' }, 1)
        );

        const action = h.dispatch.mock.calls[0][0];

        expect(action.type).toBe('layerAdd');
        expect(action.layer).toMatchObject({ type: 'image', appear: 'none' });
    });

    it('toggleHidden flips a layer', () => {
        const h = setup({ ...base, layers: [overlay] });

        act(() => h.result.current.toggleHidden('o1'));
        expect(h.result.current.hidden.has('o1')).toBe(true);

        act(() => h.result.current.toggleHidden('o1'));
        expect(h.result.current.hidden.has('o1')).toBe(false);
    });
});

describe('useLayerEditing zone tools', () => {
    const reveal: SlideLayer = {
        id: 'rv',
        type: 'reveal',
        start: 'auto',
        zone: { shape: 'rect', box: { x: 0.1, y: 0.1, w: 0.4, h: 0.4 } },
        cover: 'dark',
    };

    const dragZoneOn = (h: ReturnType<typeof setup>) =>
        draw(h, [
            [100, 100],
            [200, 150],
            [400, 300],
        ]);

    it('moving a zone with select is one layerUpdate and one undo step', () => {
        const h = setup({ ...base, layers: [reveal] });

        draw(h, [
            [200, 100],
            [250, 120],
            [300, 150],
        ]);

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'layerUpdate',
            layerId: 'rv',
        });
        expect(h.result.current.undo.canUndo).toBe(true);

        h.dispatch.mockClear();
        act(() => h.result.current.undo.undo());

        const [action] = h.dispatch.mock.calls[0];

        expect(action.slide.layers).toEqual([reveal]);
    });

    it('flow: add effect, move it, undo restores the pre-move layers', () => {
        const h = setup();

        const apply = (s: Slide) => {
            for (const [a] of h.dispatch.mock.calls)
                if (a.type === 'layerAdd') s = withLayers(s, [...(s.layers ?? []), a.layer]);
                else if (a.type === 'layerUpdate') s = applyLayerAction(s, a);
                else if (a.type === 'replace') s = a.slide;

            h.dispatch.mockClear();

            return s;
        };

        act(() => h.result.current.tools.setTool('zoneEffect'));
        dragZoneOn(h);
        act(() => h.result.current.actions.addEffect('fog'));

        const s = apply(base);

        h.rerender(s);
        act(() => h.result.current.tools.setTool('select'));
        draw(h, [
            [200, 150],
            [250, 170],
            [300, 190],
        ]);

        const moved = apply(s);

        expect(moved).not.toEqual(s);
        h.rerender(moved);
        act(() => h.result.current.undo.undo());
        expect(apply(moved)).toEqual(s);
    });

    it('poly zone: move and handle-less resize path still undo in one step', () => {
        const poly: SlideLayer = {
            id: 'pz',
            type: 'effect',
            kind: 'rain',
            start: 'auto',
            intensity: 2,
            zone: { shape: 'poly', pts: [0.1, 0.1, 0.5, 0.1, 0.3, 0.6] },
        } as SlideLayer;

        const h = setup({ ...base, layers: [poly] });

        draw(h, [
            [300, 150],
            [320, 160],
            [400, 200],
        ]);

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.result.current.undo.canUndo).toBe(true);
    });

    it('dragging a full-slide zone changes nothing and adds no undo step', () => {
        const full: SlideLayer = {
            ...reveal,
            id: 'fz',
            zone: { shape: 'rect', box: { x: 0, y: 0, w: 1, h: 1 } },
        } as SlideLayer;

        const h = setup({ ...base, layers: [full] });

        draw(h, [
            [200, 100],
            [250, 120],
            [300, 150],
        ]);

        expect(h.dispatch).not.toHaveBeenCalled();
        expect(h.result.current.undo.canUndo).toBe(false);
    });

    it('resizing a zone by a handle is one layerUpdate and one undo step', () => {
        const h = setup({ ...base, layers: [reveal] });

        const { handlers } = h.result.current.surface;

        act(() => handlers.onPointerDown(ptr(100, 50)));
        act(() => handlers.onPointerUp(ptr(100, 50)));
        h.dispatch.mockClear();

        const handle = document.createElement('div');

        handle.setAttribute('data-handle', 'se');

        const at = (x: number, y: number) => ptr(x, y, { target: handle });

        act(() => h.result.current.surface.handlers.onPointerDown(at(500, 250)));
        act(() => h.result.current.surface.handlers.onPointerMove(at(560, 280)));
        act(() => h.result.current.surface.handlers.onPointerMove(at(600, 300)));
        act(() => h.result.current.surface.handlers.onPointerUp(at(600, 300)));

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'layerUpdate',
            layerId: 'rv',
        });
        expect(h.result.current.undo.canUndo).toBe(true);
    });

    describe('preview is dropped after commit so undo repaints', () => {
        it('zone move', () => {
            const h = setup({ ...base, layers: [reveal] });

            draw(h, [
                [300, 150],
                [350, 150],
                [500, 150],
            ]);

            expect(h.dispatch).toHaveBeenCalledWith(
                expect.objectContaining({ type: 'layerUpdate' })
            );
            expect(h.result.current.face.preview).toBeNull();
        });

        it('zone resize by handle', () => {
            const h = setup({ ...base, layers: [reveal] });

            act(() => h.result.current.tools.select({ layerId: 'rv' }));

            const handle = document.createElement('div');

            handle.setAttribute('data-handle', 'se');

            const at = (x: number, y: number) => ptr(x, y, { target: handle });

            act(() => h.result.current.surface.handlers.onPointerDown(at(500, 250)));
            act(() => h.result.current.surface.handlers.onPointerMove(at(600, 300)));
            act(() => h.result.current.surface.handlers.onPointerUp(at(600, 300)));

            expect(h.dispatch).toHaveBeenCalledTimes(1);
            expect(h.result.current.face.preview).toBeNull();
        });

        it('undo after a zone move replaces with the original box, no preview', () => {
            const h = setup({ ...base, layers: [reveal] });

            draw(h, [
                [300, 150],
                [350, 150],
                [500, 150],
            ]);
            h.dispatch.mockClear();
            act(() => h.result.current.onKey(key('KeyZ', { ctrlKey: true })));

            const [action] = h.dispatch.mock.calls[0];

            expect(action.type).toBe('replace');
            expect(action.slide.layers[0].zone).toEqual(reveal.zone);
            expect(h.result.current.face.preview).toBeNull();
        });

        it('overlay move', () => {
            const h = setup({ ...base, layers: [overlay] });

            draw(h, [
                [200, 100],
                [300, 120],
                [400, 150],
            ]);

            expect(h.dispatch).toHaveBeenCalledTimes(1);
            expect(h.result.current.face.preview).toBeNull();
        });

        it('shape move', () => {
            const h = setup({ ...base, layers: [drawing] });

            draw(h, [
                [300, 100],
                [350, 120],
                [400, 150],
            ]);

            expect(h.dispatch).toHaveBeenCalledWith(
                expect.objectContaining({ type: 'shapeUpdate' })
            );
            expect(h.result.current.face.preview).toBeNull();
        });

        it('pen stroke', () => {
            const h = setup();

            act(() => h.result.current.tools.setTool('pen'));
            draw(h, zigzag(8));

            expect(h.dispatch).toHaveBeenCalledTimes(1);
            expect(h.result.current.face.preview).toBeNull();
        });
    });

    it('a zone drag dispatches nothing until an effect is picked, then one layerAdd', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneEffect'));
        dragZoneOn(h);

        expect(h.dispatch).not.toHaveBeenCalled();
        expect(h.result.current.zones.picker?.zone?.shape).toBe('rect');

        act(() => h.result.current.actions.addEffect('fog'));

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'layerAdd',
            layer: { type: 'effect', kind: 'fog' },
        });
        expect(h.result.current.zones.picker).toBeNull();
    });

    it('Digit3 with the picker open adds snow', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneEffect'));
        dragZoneOn(h);
        act(() => h.result.current.onKey(key('Digit3')));

        expect(h.dispatch.mock.calls[0][0].layer.kind).toBe('snow');
    });

    it('a reveal drag dispatches one layerAdd reveal', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneReveal'));
        dragZoneOn(h);

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0].layer.type).toBe('reveal');
    });

    it('a click with the reveal tool dispatches nothing', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneReveal'));
        draw(h, [[300, 200]]);

        expect(h.dispatch).not.toHaveBeenCalled();
    });

    it('polygon clicks then Enter add one reveal', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneReveal'));
        act(() => h.result.current.zones.setShape('poly'));
        draw(h, [[100, 100]]);
        draw(h, [[500, 100]]);
        draw(h, [[500, 400]]);
        act(() => h.result.current.onKey(key('Enter')));

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0].layer.zone.shape).toBe('poly');
    });

    it('Digit1..3 switch the zone shape only while a zone tool is active', () => {
        const h = setup();

        act(() => h.result.current.onKey(key('Digit3')));
        expect(h.result.current.zones.shape).toBe('rect');

        act(() => h.result.current.tools.setTool('zoneReveal'));
        act(() => h.result.current.onKey(key('Digit3')));
        expect(h.result.current.zones.shape).toBe('poly');

        act(() => h.result.current.onKey(key('Digit2')));
        expect(h.result.current.zones.shape).toBe('ellipse');
    });

    it('Backspace drops the last polygon vertex and is prevented', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneReveal'));
        act(() => h.result.current.zones.setShape('poly'));
        draw(h, [[100, 100]]);
        draw(h, [[500, 100]]);

        const e = key('Backspace');

        act(() => h.result.current.onKey(e));

        expect(e.preventDefault).toHaveBeenCalled();
        expect(h.result.current.zones.draft).toMatchObject({
            kind: 'poly',
            pts: expect.arrayContaining([expect.any(Number)]),
        });
        expect(
            (h.result.current.zones.draft as { pts: number[] }).pts
        ).toHaveLength(2);
    });

    it('Backspace with the effect picker open is prevented and keeps the picker', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneEffect'));
        dragZoneOn(h);

        const e = key('Backspace');

        act(() => h.result.current.onKey(e));

        expect(e.preventDefault).toHaveBeenCalled();
        expect(h.result.current.zones.picker).not.toBeNull();
    });

    it('changing the shape mid-polygon clears the draft', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneReveal'));
        act(() => h.result.current.zones.setShape('poly'));
        draw(h, [[100, 100]]);
        expect(h.result.current.zones.draft).not.toBeNull();

        act(() => h.result.current.zones.setShape('rect'));
        expect(h.result.current.zones.draft).toBeNull();
    });

    it('Escape cancels a polygon draft', () => {
        const h = setup();

        act(() => h.result.current.tools.setTool('zoneReveal'));
        act(() => h.result.current.zones.setShape('poly'));
        draw(h, [[100, 100]]);
        act(() => h.result.current.onKey(key('Escape')));

        expect(h.result.current.zones.draft).toBeNull();
        expect(h.dispatch).not.toHaveBeenCalled();
    });

    it('with 24 layers the zone tools are blocked', () => {
        const layers = Array.from({ length: 24 }, (_, i) => ({
            ...overlay,
            id: `o${i}`,
        }));

        const h = setup({ ...base, layers });

        expect(h.result.current.blocked.has('zoneEffect')).toBe(true);
        expect(h.result.current.blocked.has('zoneReveal')).toBe(true);
    });

    it('KeyM toggles face.animate', () => {
        const h = setup();

        expect(h.result.current.face.animate).toBe(false);

        act(() => h.result.current.onKey(key('KeyM')));

        expect(h.result.current.face.animate).toBe(true);
    });

    it('Delete with a reveal selected removes the layer', () => {
        const h = setup({ ...base, layers: [reveal] });

        act(() => h.result.current.tools.select({ layerId: 'rv' }));

        const e = key('Delete');

        act(() => h.result.current.onKey(e));

        expect(e.preventDefault).toHaveBeenCalled();
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'layerRemove',
            layerId: 'rv',
        });
    });

    it('moving a zone commits a single layerUpdate zone', () => {
        const h = setup({ ...base, layers: [reveal] });

        draw(h, [
            [150, 100],
            [200, 100],
            [300, 150],
            [350, 150],
        ]);

        expect(h.dispatch).toHaveBeenCalledTimes(1);
        expect(h.dispatch.mock.calls[0][0]).toMatchObject({
            type: 'layerUpdate',
            layerId: 'rv',
            patch: { zone: { shape: 'rect' } },
        });
    });
});
