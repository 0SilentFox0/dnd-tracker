// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    GRAPH_STATUS_COLOR,
    GraphNodeShape,
    type GraphNodeShapeProps,
} from '@/components/scenario/graph/GraphNodeShape';
import { GRAPH_SCENE_W, GRAPH_TYPE_STYLE } from '@/lib/constants/campaign/scenario-graph';

const node = (over: Partial<GraphNodeShapeProps['node']> = {}) => ({
    id: 'scene:a',
    kind: 'scene' as const,
    pageKind: 'scene' as const,
    label: 'A',
    degree: 2,
    missing: false,
    refId: 'a',
    hidden: 0,
    x: 10,
    y: 20,
    ...over,
});

const actions = {
    onHover: vi.fn(),
    onSelect: vi.fn(),
    onClear: vi.fn(),
    onOpen: vi.fn(),
};

const mount = (
    value: GraphNodeShapeProps['node'],
    flags: Partial<GraphNodeShapeProps> = {}
) => {
    const { container } = render(
        <svg>
            <GraphNodeShape
                node={value}
                selected={false}
                dimmed={false}
                matched={false}
                hovered={false}
                labelled={false}
                actions={actions}
                {...flags}
            />
        </svg>
    );

    return container.querySelector('[data-node-id]') as SVGGElement;
};

const entity = (over: Partial<GraphNodeShapeProps['node']> = {}) =>
    node({ id: 'unit:g', kind: 'entity', pageKind: undefined, type: 'unit', ...over });

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('GraphNodeShape', () => {
    it('a scene is a card with its number and status colour', () => {
        const g = mount(node({ order: 2, status: 'ready' }));

        const [card, stripe] = g.querySelectorAll('rect');

        expect(card.getAttribute('width')).toBe(String(GRAPH_SCENE_W));
        expect(card.getAttribute('stroke-dasharray')).toBeNull();
        expect(stripe.getAttribute('fill')).toBe(GRAPH_STATUS_COLOR.ready);
        expect(g.textContent).toContain('#3');
    });

    it('a page outside the story is a smaller dashed card with a shorter title', () => {
        const label = 'A title of thirty characters..';

        const wide = mount(node({ label })).textContent;

        cleanup();

        const g = mount(node({ pageKind: 'note', label }));

        expect(g.querySelector('rect')?.getAttribute('stroke-dasharray')).toBe('5 3');
        expect(
            Number(g.querySelector('rect')?.getAttribute('width'))
        ).toBeLessThan(GRAPH_SCENE_W);
        expect(g.textContent?.length).toBeLessThan(wide?.length ?? 0);
    });

    it('an entity is a circle that grows with its links, up to eight', () => {
        const radius = (degree: number) => {
            const r = mount(entity({ degree }))
                .querySelector('.graph-shape')
                ?.getAttribute('r');

            cleanup();

            return Number(r);
        };

        expect([radius(0), radius(8), radius(20)]).toEqual([16, 24, 24]);
    });

    it('an entity shows its name only when something points at it', () => {
        const names = (flags: Partial<GraphNodeShapeProps>) => {
            const n = mount(entity(), flags).querySelectorAll(':scope > text').length;

            cleanup();

            return n;
        };

        expect(names({})).toBe(0);
        for (const flag of ['selected', 'matched', 'labelled', 'hovered'])
            expect(names({ [flag]: true })).toBe(1);
    });

    it('selection rings an entity, not a scene', () => {
        const ring = (g: Element) =>
            g.querySelector<SVGElement>(':scope > circle[stroke-dasharray="3 3"]');

        expect(ring(mount(entity(), { selected: true }))?.style.display).toBe('');
        cleanup();
        expect(ring(mount(node(), { selected: true }))?.style.display).toBe('none');
        cleanup();
        expect(ring(mount(entity()))).toBeNull();
    });

    it('a missing entity is struck through, dashed and marked', () => {
        const g = mount(entity({ missing: true }), { selected: true });

        expect(g.querySelector('.graph-shape')?.getAttribute('stroke-dasharray')).toBe('4 3');
        expect(g.querySelector('[data-broken-marker]')).toBeTruthy();
        expect(
            g.querySelector<SVGElement>(':scope > text')?.style.textDecoration
        ).toBe('line-through');
    });

    it('keeps the colour of its type', () => {
        expect(
            mount(entity()).querySelector('.graph-shape')?.getAttribute('stroke')
        ).toBe(GRAPH_TYPE_STYLE.unit.color);
    });

    it('answers the pointer and the keyboard', () => {
        const g = mount(entity());

        fireEvent.pointerEnter(g);
        fireEvent.pointerLeave(g);
        fireEvent.click(g);
        fireEvent.keyDown(g, { key: ' ' });
        fireEvent.keyDown(g, { key: 'Escape' });
        fireEvent.doubleClick(g);

        expect(actions.onHover.mock.calls).toEqual([['unit:g'], [null]]);
        expect(actions.onSelect).toHaveBeenCalledTimes(2);
        expect(actions.onClear).toHaveBeenCalledOnce();
        expect(actions.onOpen).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'unit:g' })
        );
    });
});
