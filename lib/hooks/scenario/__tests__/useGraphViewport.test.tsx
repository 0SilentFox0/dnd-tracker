// @vitest-environment happy-dom
import { useEffect } from 'react';
import {
    act,
    cleanup,
    createEvent,
    fireEvent,
    render,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useGraphViewport } from '../useGraphViewport';

import type {
    PositionedGraph,
    PositionedNode,
} from '@/lib/utils/scenario/graph/layout';

const graphOf = (w: number, h: number): PositionedGraph => ({
    nodes: [],
    edges: [],
    sequence: [],
    relations: [],
    bounds: { minX: 0, minY: 0, w, h },
});

const node = (id: string, x: number, y: number) =>
    ({ id, x, y }) as PositionedNode;

const graph = graphOf(1100, 400);

const nodes = new Map([['n1', node('n1', 500, 300)]]);

type Props = {
    graph: PositionedGraph;
    focus: { id: string; n: number } | null;
    byId: ReadonlyMap<string, PositionedNode>;
};

let view: ReturnType<typeof useGraphViewport>;

const onNodeClick = vi.fn();

function Graph(props: Props) {
    const v = useGraphViewport(props.graph, props.focus, props.byId);

    const { svgRef, handlers } = v;

    useEffect(() => {
        view = v;
    });

    return (
        <svg ref={svgRef} data-testid="svg" {...handlers}>
            <g data-testid="node" onClick={onNodeClick} />
        </svg>
    );
}

const setup = (over: Partial<Props> = {}) => {
    const props = { graph, focus: null, byId: nodes, ...over };

    const r = render(<Graph {...props} />);

    return {
        svg: r.getByTestId('svg'),
        node: r.getByTestId('node'),
        update: (next: Partial<Props>) =>
            r.rerender(<Graph {...props} {...next} />),
    };
};

const centre = () => [view.box.x + view.box.w / 2, view.box.y + view.box.h / 2];

const pointer = (x: number, y: number) => ({
    pointerId: 1,
    pointerType: 'mouse',
    buttons: 1,
    clientX: x,
    clientY: y,
});

beforeEach(() => {
    onNodeClick.mockClear();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 600,
        height: 450,
    } as DOMRect);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('useGraphViewport', () => {
    it('shows the whole graph, and again when another graph comes', () => {
        const { update } = setup();

        expect(view.box).toEqual({ x: -50, y: -250, w: 1200, h: 900 });

        act(() => view.zoomAt(0.5));
        expect(view.box.w).toBe(600);

        update({ graph: { ...graph } });
        expect(view.box.w).toBe(600);

        update({ graph: graphOf(1500, 400) });
        expect(view.box.w).toBe(1600);
    });

    it('fit follows the shape of the element', () => {
        setup();
        vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue({
            width: 600,
            height: 300,
        } as DOMRect);

        act(() => view.fit());
        expect(view.box).toMatchObject({ w: 1200, h: 600 });
    });

    it('centres on the node in focus without changing the zoom', () => {
        const { update } = setup();

        update({ focus: { id: 'n1', n: 1 } });

        expect(centre()).toEqual([500, 300]);
        expect(view.box.w).toBe(1200);
    });

    it('the same node focused again centres again', () => {
        const { update } = setup();

        update({ focus: { id: 'n1', n: 1 } });
        act(() => view.fit());
        expect(centre()).not.toEqual([500, 300]);

        update({ focus: { id: 'n1', n: 2 } });
        expect(centre()).toEqual([500, 300]);
    });

    it('a node that is not laid out yet is centred when it appears', () => {
        const { update } = setup();

        const focus = { id: 'late', n: 1 };

        update({ focus });
        expect(centre()).toEqual([550, 200]);

        update({ focus, byId: new Map([['late', node('late', 10, 20)]]) });
        expect(centre()).toEqual([10, 20]);
    });

    it('a sideways swipe of a trackpad pans and keeps the zoom', () => {
        const { svg } = setup();

        const wheel = createEvent.wheel(svg, { deltaX: 40, deltaY: 0 });

        fireEvent(svg, wheel);

        // scale 2
        expect(view.box).toEqual({ x: 30, y: -250, w: 1200, h: 900 });
    });

    it('the wheel keeps the point under the cursor', () => {
        const { svg } = setup();

        // scale 2: the cursor is over x -50 + 150 * 2, y -250 + 90 * 2
        const wheel = createEvent.wheel(svg, { deltaY: -100 });

        // happy-dom's WheelEvent has no pointer position
        Object.assign(wheel, { clientX: 150, clientY: 90 });
        fireEvent(svg, wheel);

        const { box } = view;

        expect(box.w).toBeLessThan(1200);
        expect(box.x + (150 / 600) * box.w).toBeCloseTo(250);
        expect(box.y + (90 / 450) * box.h).toBeCloseTo(-70);
    });

    it('a drag moves the graph by its own scale and eats the click', () => {
        const { svg, node: inner } = setup();

        fireEvent.pointerDown(svg, pointer(100, 100));
        fireEvent.pointerMove(svg, pointer(130, 90));
        fireEvent.pointerUp(svg, pointer(130, 90));
        fireEvent.click(inner);

        expect([view.box.x, view.box.y]).toEqual([-110, -230]);
        expect(onNodeClick).not.toHaveBeenCalled();

        fireEvent.pointerDown(svg, pointer(100, 100));
        fireEvent.pointerUp(svg, pointer(100, 100));
        fireEvent.click(inner);
        expect(onNodeClick).toHaveBeenCalledTimes(1);
    });
});
