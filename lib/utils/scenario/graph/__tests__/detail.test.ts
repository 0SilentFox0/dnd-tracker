import { describe, expect, it } from 'vitest';

import { graphSelection } from '@/lib/utils/scenario/graph/detail';
import type { PositionedGraph } from '@/lib/utils/scenario/graph/layout';
import { layoutGraph } from '@/lib/utils/scenario/graph/layout';
import type {
    GraphEdge,
    GraphModel,
    GraphNode,
} from '@/lib/utils/scenario/graph/types';

const node = (id: string, kind: GraphNode['kind'] = 'entity'): GraphNode => ({
    id,
    kind,
    label: id,
    degree: 1,
    missing: false,
    refId: id,
    hidden: 0,
});

const edge = (
    source: string,
    target: string,
    over: Partial<GraphEdge> = {}
): GraphEdge => ({
    id: `${source}-${target}`,
    source,
    target,
    count: 1,
    secret: false,
    ...over,
});

const model: GraphModel = {
    nodes: [node('s1', 'scene'), node('s2', 'scene'), node('u1'), node('c1')],
    edges: [edge('s1', 'u1', { count: 2, secret: true }), edge('s2', 'c1')],
    sequence: [edge('s1', 's2')],
    relations: [edge('c1', 'u1', { label: 'hunts' })],
    truncated: 0,
    collapsedLeaves: 0,
    entityTotal: 2,
};

const graph: PositionedGraph = layoutGraph(model);

describe('graphSelection', () => {
    it('lists links and relations from either end of an edge', () => {
        const { nodes, edges, detail } = graphSelection(model, graph, 'u1');

        expect([...nodes].sort()).toEqual(['c1', 's1', 'u1']);
        expect(edges.size).toBe(2);
        expect(detail?.links).toMatchObject([
            { node: { id: 's1' }, count: 2, secret: true },
        ]);
        expect(detail?.relations).toMatchObject([
            { node: { id: 'c1' }, label: 'hunts' },
        ]);
    });

    it('leaves the story thread out of a scene', () => {
        const { nodes, detail } = graphSelection(model, graph, 's2');

        expect([...nodes].sort()).toEqual(['c1', 's2']);
        expect(detail?.links.map((l) => l.node.id)).toEqual(['c1']);
    });

    it('is one empty value without a node on the graph', () => {
        const none = graphSelection(model, graph, null);

        expect(none.detail).toBeNull();
        expect(graphSelection(model, graph, 'gone')).toBe(none);
        expect(graphSelection(null, null, 'u1')).toBe(none);
    });
});
