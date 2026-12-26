// @vitest-environment happy-dom
import { useReducer, useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLayerEditing } from '../useLayerEditing';
import { drawing, overlay, ptr, rect, reveal, slideOf, type XY } from './gesture-harness';

import { type DeckDraftAction, deckDraftReducer } from '@/lib/utils/show/deck-draft';
import type { Rect, Size } from '@/lib/utils/show/layers/geometry';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

const RECT: Rect = { left: 0, top: 0, width: 1000, height: 500 };

const NATURAL: Size = { width: 2000, height: 1000 };

function setup(...layers: SlideLayer[]) {
    const notify = vi.fn();

    const actions: DeckDraftAction[] = [];

    let renders = 0;

    const slides: Slide[] = [slideOf(...layers), { ...slideOf(overlay('o9')), id: 'other' }];

    const hook = renderHook(() => {
        renders++;

        const [draft, reduce] = useReducer(deckDraftReducer, { title: 'T', slides });

        const [at, goTo] = useState(0);

        const [dispatch] = useState(() => (a: DeckDraftAction) => {
            actions.push(a);
            reduce(a);
        });

        const slide = draft.slides[at] ?? null;

        return { goTo, slide, edit: useLayerEditing({ editor: { dispatch, epoch: 0 }, slide, notify }) };
    });

    const edit = () => hook.result.current.edit;

    act(() => {
        edit().surface.bind({ getBoundingClientRect: () => RECT } as HTMLDivElement);
        edit().face.onFrame(RECT, NATURAL);
    });

    return {
        edit,
        actions,
        notify,
        goTo: (i: number) => act(() => hook.result.current.goTo(i)),
        layers: () => hook.result.current.slide?.layers ?? [],
        renders: () => renders,
        press: (p: XY) => act(() => edit().surface.handlers.onPointerDown(ptr(p))),
        move: (p: XY) => act(() => edit().surface.handlers.onPointerMove(ptr(p))),
        release: (p: XY) => act(() => edit().surface.handlers.onPointerUp(ptr(p))),
    };
}

const shapesOf = (layer: SlideLayer | undefined) => (layer?.type === 'drawing' ? layer.shapes : []);

describe('useLayerEditing: image frame', () => {
    it('an equal frame renders nothing, a new or lost one does', () => {
        const h = setup();

        const before = h.renders();

        act(() => h.edit().face.onFrame({ ...RECT }, { ...NATURAL }));
        expect(h.renders()).toBe(before);
        expect(h.edit().surface.aspect).toBe(2);

        act(() => h.edit().face.onFrame({ ...RECT, left: 5 }, { width: 1500, height: 1000 }));
        expect(h.edit().surface.aspect).toBe(1.5);

        act(() => h.edit().face.onFrame(null, null));
        expect(h.edit().surface.aspect).toBe(1);
    });

    it('a new overlay keeps its own proportions on the image', () => {
        const h = setup();

        act(() => h.edit().tools.setTool('pen'));
        act(() => h.edit().actions.addOverlay({ kind: 'upload', url: '/p.png' }, 1));

        const [layer] = h.layers();

        expect(layer).toMatchObject({ type: 'image', start: 'auto', appear: 'none' });
        expect(layer.type === 'image' && layer.box.h / layer.box.w).toBeCloseTo(2, 3);
        expect(h.edit().tools.tool).toBe('select');
        expect(h.edit().tools.selection).toEqual({ layerId: layer.id });
    });
});

describe('useLayerEditing: selection', () => {
    it('the frame follows the preview of the drag', () => {
        const h = setup(overlay('o1'));

        h.press([200, 150]);
        expect(h.edit().surface.selection?.box).toEqual({ x: 0.1, y: 0.1, w: 0.3, h: 0.4 });

        h.move([300, 200]);
        expect(h.edit().surface.selection?.box).toEqual({ x: 0.2, y: 0.2, w: 0.3, h: 0.4 });
        expect(h.edit().surface.selection?.handles).toHaveLength(4);
        expect(h.layers()).toEqual([overlay('o1')]);
    });

    it('another slide drops the selection, the preview, the zone draft and the history', () => {
        const h = setup(overlay('o1'));

        act(() => h.edit().actions.update('o1', { start: 'manual' }));
        h.press([200, 150]);
        h.move([300, 200]);
        expect(h.edit().face.preview).not.toBeNull();
        expect(h.edit().undo.canUndo).toBe(true);

        h.goTo(1);

        expect(h.edit().face.preview).toBeNull();
        expect(h.edit().tools.selection).toBeNull();
        expect(h.edit().surface.selection).toBeNull();
        expect(h.edit().undo.canUndo).toBe(false);
    });

    it('a removed layer is deselected, another one leaves the selection alone', () => {
        const h = setup(overlay('o1'), reveal);

        act(() => h.edit().tools.select({ layerId: 'o1' }));
        act(() => h.edit().actions.remove('rv'));
        expect(h.edit().tools.selection).toEqual({ layerId: 'o1' });

        act(() => h.edit().actions.remove('o1'));
        expect(h.layers()).toEqual([]);
        act(() => h.edit().undo.undo());
        expect(h.edit().tools.selection).toBeNull();
    });
});

describe('useLayerEditing: layer actions', () => {
    it('each action is one history step', () => {
        const h = setup(overlay('o1'), overlay('o2'));

        act(() => h.edit().actions.move('o1', 1));
        expect(h.layers().map((l) => l.id)).toEqual(['o2', 'o1']);

        act(() => h.edit().actions.update('o1', { name: 'Gate' }));
        act(() => h.edit().actions.duplicate('o1'));

        const copy = h.layers()[2];

        expect(copy).toMatchObject({ type: 'image', name: 'Gate' });
        expect(copy.id).not.toBe('o1');
        expect(h.edit().tools.selection).toEqual({ layerId: copy.id });

        act(() => h.edit().undo.undo());
        act(() => h.edit().undo.undo());
        act(() => h.edit().undo.undo());
        expect(h.layers()).toEqual([overlay('o1'), overlay('o2')]);
        expect(h.edit().undo.canUndo).toBe(false);

        act(() => h.edit().undo.redo());
        expect(h.layers().map((l) => l.id)).toEqual(['o2', 'o1']);
    });

    it('an effect needs an open picker, lightning takes no zone', () => {
        const h = setup();

        act(() => h.edit().actions.addEffect('fog'));
        expect(h.actions).toEqual([]);

        act(() => h.edit().zones.openPicker({ at: [0.5, 0.5], zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } } }));
        act(() => h.edit().actions.addEffect('lightning'));
        expect(h.layers()).toMatchObject([{ type: 'effect', kind: 'lightning', intensity: 2 }]);
        expect(h.layers()[0]).not.toHaveProperty('zone');
        expect(h.edit().zones.picker).toBeNull();
    });
});

describe('useLayerEditing: text', () => {
    const type = (h: ReturnType<typeof setup>, value: string) => {
        act(() => h.edit().tools.setTool('text'));
        h.press([500, 250]);
        h.release([500, 250]);
        act(() => h.edit().commitText(value));
    };

    it('takes the ink style and joins the selected drawing', () => {
        const h = setup(drawing('d1', rect('r1', 0.2)));

        act(() => h.edit().tools.select({ layerId: 'd1' }));
        act(() => h.edit().tools.setStyle({ color: 'ember', width: 'l' }));
        type(h, ' Gate ');

        expect(shapesOf(h.layers()[0])[1]).toMatchObject({ kind: 'text', at: [0.5, 0.5], text: 'Gate', color: 'ember', width: 'l', size: 'l' });
        expect(h.edit().tools.selection).toEqual({ layerId: 'd1' });
        expect(h.actions).toHaveLength(1);
    });

    it('a full drawing refuses the label', () => {
        const h = setup(drawing('d1', ...Array.from({ length: 200 }, (_, i) => rect(`r${i}`, 0.2))));

        act(() => h.edit().tools.select({ layerId: 'd1' }));
        type(h, 'Gate');

        expect(h.notify.mock.calls).toEqual([['showEditor.budget.shapes']]);
        expect(h.actions).toEqual([]);
    });

    it('another tool closes the editor and a late blur adds nothing', () => {
        const h = setup();

        act(() => h.edit().tools.setTool('text'));
        h.press([500, 250]);
        h.release([500, 250]);
        expect(h.edit().text).not.toBeNull();

        act(() => h.edit().tools.setTool('pen'));
        expect(h.edit().text).toBeNull();

        act(() => h.edit().commitText('late'));
        expect(h.actions).toEqual([]);
    });
});

describe('useLayerEditing: changing the tool', () => {
    it('drops the gesture, the zone draft and the picker', () => {
        const h = setup();

        act(() => h.edit().tools.setTool('zoneReveal'));
        h.press([100, 100]);
        h.move([300, 200]);
        expect(h.edit().zones.draft).not.toBeNull();

        act(() => h.edit().tools.setTool('pen'));
        expect(h.edit().zones.draft).toBeNull();

        h.release([300, 200]);
        expect(h.actions).toEqual([]);
    });

    it('a refused tool still drops them and keeps the old tool', () => {
        const h = setup(...Array.from({ length: 24 }, (_, i) => overlay(`o${i}`)));

        h.press([200, 150]);
        h.move([300, 200]);
        act(() => h.edit().tools.setTool('zoneEffect'));

        expect(h.edit().tools.tool).toBe('select');
        expect(h.edit().face.preview).toBeNull();
        expect(h.notify.mock.calls).toEqual([['showEditor.budget.layers']]);
    });
});

describe('useLayerEditing: identity', () => {
    it('the callbacks given to the slide keep their identity, the sets only change with their content', () => {
        const h = setup(overlay('o1'));

        const { surface, face, hidden, blocked, budget } = h.edit();

        h.press([200, 150]);
        h.move([300, 200]);

        expect(h.edit().surface.bind).toBe(surface.bind);
        expect(h.edit().face.onFrame).toBe(face.onFrame);
        expect(h.edit().hidden).toBe(hidden);
        expect(h.edit().blocked).toBe(blocked);
        expect(h.edit().budget).toBe(budget);
    });
});
