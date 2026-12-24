import type { PositionedGraph } from './layout';
import { neighbors } from './model';
import type { GraphDetail, GraphEdge, GraphModel, GraphNode } from './types';

export interface GraphSelection {
    nodes: ReadonlySet<string>;
    edges: ReadonlySet<string>;
    detail: GraphDetail | null;
}

const NO_SELECTION: GraphSelection = {
    nodes: new Set(),
    edges: new Set(),
    detail: null,
};

/** The selected node with its neighbourhood; empty when the node is not on the graph. */
export function graphSelection(
    model: GraphModel | null,
    graph: PositionedGraph | null,
    selectedId: string | null
): GraphSelection {
    const node = graph?.nodes.find((n) => n.id === selectedId);

    if (!model || !graph || !node) return NO_SELECTION;

    const byId = new Map(graph.nodes.map((n) => [n.id, n]));

    const incident = <T>(
        edges: GraphEdge[],
        pick: (e: GraphEdge, other: GraphNode) => T
    ) =>
        edges.flatMap((e) => {
            const other = byId.get(e.source === node.id ? e.target : e.source);

            return (e.source === node.id || e.target === node.id) && other
                ? [pick(e, other)]
                : [];
        });

    return {
        ...neighbors(model, node.id),
        detail: {
            node,
            links: incident(model.edges, (e, other) => ({
                node: other,
                count: e.count,
                secret: e.secret,
            })),
            relations: incident(model.relations, (r, other) => ({
                node: other,
                label: r.label ?? '',
            })),
        },
    };
}
