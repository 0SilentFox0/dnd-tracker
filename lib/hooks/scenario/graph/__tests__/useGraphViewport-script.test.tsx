// @vitest-environment happy-dom
import { useEffect } from 'react';
import {
    act,
    cleanup,
    createEvent,
    fireEvent,
    render,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useGraphViewport } from '../useGraphViewport';

import type {
    PositionedGraph,
    PositionedNode,
} from '@/lib/utils/scenario/graph/layout';

const graph: PositionedGraph = {
    nodes: [],
    edges: [],
    sequence: [],
    relations: [],
    bounds: { minX: 0, minY: 0, w: 1100, h: 400 },
};

let view: ReturnType<typeof useGraphViewport>;

const byId = new Map([['n1', { id: 'n1', x: 500, y: 300 } as PositionedNode]]);

function Graph({ focus }: { focus: { id: string; n: number } | null }) {
    const v = useGraphViewport(graph, focus, byId);

    const { svgRef, handlers } = v;

    useEffect(() => {
        view = v;
    });

    return <svg ref={svgRef} data-testid="svg" {...handlers} />;
}

const rectOf = (width: number, height: number) =>
    vi
        .spyOn(Element.prototype, 'getBoundingClientRect')
        .mockReturnValue({ left: 20, top: 10, width, height } as DOMRect);

const finger = (pointerId: number, x: number, y: number) => ({
    pointerId,
    pointerType: 'touch',
    buttons: 1,
    clientX: x,
    clientY: y,
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('useGraphViewport: the numbers of every gesture', () => {
    it.each([
        ['an element of the fitted shape', 600, 450],
        ['a wide element', 900, 300],
        ['a tall element', 300, 800],
        ['an element without a size', 0, 0],
    ])('%s', (_name, width, height) => {
        const rect = rectOf(600, 450);

        const r = render(<Graph focus={null} />);

        const svg = r.getByTestId('svg');

        rect.mockRestore();
        rectOf(width, height);

        const seen: string[] = [];

        const step = (name: string, run: () => void) => {
            act(run);

            const { x, y, w, h } = view.box;

            seen.push(
                `${name}: ${[x, y, w, h].map((v) => Math.round(v * 1e6) / 1e6).join(' ')}`
            );
        };

        const wheel = (deltaY: number, x: number, y: number, deltaMode = 0) => {
            const event = createEvent.wheel(svg, { deltaY, deltaMode });

            Object.assign(event, { clientX: x, clientY: y });
            fireEvent(svg, event);
        };

        step('button in', () => view.zoomAt(1 / 1.3));
        step('button out', () => view.zoomAt(1.3));
        step('wheel in', () => wheel(-100, 170, 100));
        step('wheel out, far', () => wheel(1000, 500, 40));
        step('wheel in lines', () => wheel(-3, 25, 300, 1));
        step('drag', () => {
            fireEvent.pointerDown(svg, finger(1, 100, 100));
            fireEvent.pointerMove(svg, finger(1, 130, 90));
            fireEvent.pointerUp(svg, finger(1, 130, 90));
        });
        step('pinch', () => {
            fireEvent.pointerDown(svg, finger(1, 100, 100));
            fireEvent.pointerDown(svg, finger(2, 200, 100));
            fireEvent.pointerMove(svg, finger(2, 210, 100));
            fireEvent.pointerMove(svg, finger(2, 300, 160));
            fireEvent.pointerUp(svg, finger(2, 300, 160));
            fireEvent.pointerUp(svg, finger(1, 100, 100));
        });
        step('the closest', () => view.zoomAt(1e-6));
        step('wheel at the limit', () => wheel(-100, 170, 100));
        step('the farthest', () => view.zoomAt(1e9));
        step('fit', () => view.fit());
        act(() => view.zoomAt(2));
        step('focus', () => r.rerender(<Graph focus={{ id: 'n1', n: 1 }} />));

        expect(seen).toMatchSnapshot();
    });
});

describe('useGraphViewport: two fingers', () => {
    it('moving together drags the view with them', () => {
        rectOf(600, 450);

        const svg = render(<Graph focus={null} />).getByTestId('svg');

        // away from both zoom limits
        act(() => view.zoomAt(1.6));
        act(() => {
            fireEvent.pointerDown(svg, finger(1, 100, 100));
            fireEvent.pointerDown(svg, finger(2, 200, 100));
            // the first move of two fingers only takes their measure
            fireEvent.pointerMove(svg, finger(2, 200, 100));
        });

        const before = view.box;

        act(() => {
            // one at a time, as a touch screen reports them
            fireEvent.pointerMove(svg, finger(2, 240, 100));
            fireEvent.pointerMove(svg, finger(1, 140, 100));
        });

        expect(view.box.w).toBeCloseTo(before.w, 6);
        // 40 px of the 600 px element
        expect(view.box.x).toBeCloseTo(before.x - (40 * before.w) / 600, 6);
        expect(view.box.y).toBeCloseTo(before.y, 6);
    });
});
