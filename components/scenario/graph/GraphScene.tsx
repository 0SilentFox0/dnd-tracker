'use client';

import { useMemo, useState } from 'react';

import { GRAPH_GOLD, SEQUENCE_MARKER_ID } from './GraphEdgeLine';
import { GraphEdges } from './GraphEdges';
import { GraphNodeShape } from './GraphNodeShape';

import { pickLabels } from '@/lib/utils/scenario/graph/labels';
import type {
    PositionedGraph,
    PositionedNode,
} from '@/lib/utils/scenario/graph/layout';
import type { Box } from '@/lib/utils/scenario/graph/viewport';

export interface GraphSceneView {
    selection: { nodes: ReadonlySet<string>; edges: ReadonlySet<string> };
    selectedId: string | null;
    showSequence: boolean;
    matched: ReadonlySet<string>;
}

export interface GraphSceneActions {
    onSelect: (id: string) => void;
    onClear: () => void;
    onOpen: (node: PositionedNode) => void;
}

function GraphDefs() {
    return (
        <defs>
            <pattern
                id="graph-dots"
                width={36}
                height={36}
                patternUnits="userSpaceOnUse"
            >
                <circle
                    cx={2}
                    cy={2}
                    r={1.3}
                    fill="var(--muted-foreground)"
                    opacity={0.28}
                />
            </pattern>
            <marker
                id={SEQUENCE_MARKER_ID}
                viewBox="0 0 10 10"
                refX={8}
                refY={5}
                markerWidth={18}
                markerHeight={18}
                markerUnits="userSpaceOnUse"
                orient="auto"
            >
                <path
                    d="M2 1.5 L8 5 L2 8.5"
                    fill="none"
                    stroke={GRAPH_GOLD}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </marker>
        </defs>
    );
}

export function GraphScene({
    graph,
    byId,
    box,
    view,
    actions,
}: {
    graph: PositionedGraph;
    byId: ReadonlyMap<string, PositionedNode>;
    box: Box;
    view: GraphSceneView;
    actions: GraphSceneActions;
}) {
    const { selection, selectedId, matched } = view;

    const { onSelect, onClear, onOpen } = actions;

    const [hoverId, setHoverId] = useState<string | null>(null);

    const nodeActions = useMemo(
        () => ({ onHover: setHoverId, onSelect, onClear, onOpen }),
        [onSelect, onClear, onOpen]
    );

    const hoverEdges = useMemo(
        () =>
            hoverId
                ? new Set(
                      graph.edges
                          .filter(
                              (e) =>
                                  e.source === hoverId || e.target === hoverId
                          )
                          .map((e) => e.id)
                  )
                : null,
        [hoverId, graph.edges]
    );

    const labelled = useMemo(
        () =>
            pickLabels(graph.nodes, new Set([...selection.nodes, ...matched])),
        [graph.nodes, selection.nodes, matched]
    );

    return (
        <>
            <GraphDefs />
            <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                fill="url(#graph-dots)"
                pointerEvents="none"
            />
            <g>
                <GraphEdges
                    graph={graph}
                    byId={byId}
                    view={view}
                    lit={selectedId ? selection.edges : hoverEdges}
                />
                {graph.nodes.map((node) => (
                    <GraphNodeShape
                        key={node.id}
                        node={node}
                        selected={node.id === selectedId}
                        dimmed={!!selectedId && !selection.nodes.has(node.id)}
                        matched={matched.has(node.id)}
                        hovered={node.id === hoverId}
                        labelled={labelled.has(node.id)}
                        actions={nodeActions}
                    />
                ))}
            </g>
        </>
    );
}
