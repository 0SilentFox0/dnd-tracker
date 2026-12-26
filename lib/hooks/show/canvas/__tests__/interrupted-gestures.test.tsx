// @vitest-environment happy-dom
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { cancel, click, down, drawing, move, overlay, rect, setup, slideOf, up } from './gesture-harness';

import type { CanvasToolId } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/media/show';

describe('a cancelled zone gesture', () => {
    it.each(['zoneReveal', 'zoneEffect'] as const)('%s: takes the dragged draft away', (tool) => {
        const h = setup(slideOf(), { tool });

        down(h, [150, 150]);
        move(h, [300, 200]);
        expect(h.now().zones.draft).toMatchObject({ kind: 'drag' });

        cancel(h, [300, 200]);
        expect(h.now().zones.draft).toBeNull();
        expect(h.now().zones.picker).toBeNull();
        expect(h.added).not.toHaveBeenCalled();
    });

    it('polygon: keeps the points put before the cancelled press', () => {
        const h = setup(slideOf(), { tool: 'zoneReveal' });

        act(() => h.now().zones.setShape('poly'));
        click(h, [100, 100]);
        click(h, [300, 100]);
        down(h, [300, 300]);
        cancel(h, [300, 300]);

        expect(h.now().zones.draft).toMatchObject({ kind: 'poly', pts: [0.1, 0.2, 0.3, 0.2] });
    });
});

describe('a gesture in progress while the slide changes', () => {
    const cases: [CanvasToolId, Slide][] = [
        ['pen', slideOf()],
        ['line', slideOf()],
        ['rect', slideOf()],
        ['eraser', slideOf(drawing('d1', rect('r1', 0.2)))],
        ['select', slideOf(overlay('o1'))],
        ['text', slideOf()],
        ['zoneReveal', slideOf()],
        ['zoneEffect', slideOf()],
    ];

    it.each(cases)('%s: does not land on the new slide', (tool, slide) => {
        const h = setup(slide, { tool });

        down(h, [250, 150]);
        move(h, [300, 200]);
        act(() => h.now().goTo(1));

        move(h, [400, 300]);
        expect(h.now().preview).toBeNull();
        expect(h.now().zones.draft).toBeNull();

        up(h, [400, 300]);
        expect(h.now().slide?.id).toBe('other');
        expect(h.now().preview).toBeNull();
        expect(h.now().text).toBeNull();
        expect(h.now().zones.draft).toBeNull();
        expect(h.now().zones.picker).toBeNull();
        expect(h.now().undo.canUndo).toBe(false);
        expect(h.actions).toEqual([]);
        expect(h.added).not.toHaveBeenCalled();
    });

    it('line: a press begun on the old slide does not start a line on the new one', () => {
        const h = setup(slideOf(), { tool: 'line' });

        down(h, [100, 100]);
        act(() => h.now().goTo(1));
        up(h, [100, 100]);

        click(h, [500, 300]);
        expect(h.actions).toEqual([]);
    });
});
