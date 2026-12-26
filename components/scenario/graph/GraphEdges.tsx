'use client';

import { useTranslations } from 'next-intl';

import { GRAPH_GOLD, GraphEdgeLine } from './GraphEdgeLine';
import type { GraphSceneView } from './GraphScene';

import { GRAPH_TYPE_STYLE } from '@/lib/constants/campaign/scenario-graph';
import type {
    PositionedGraph,
    PositionedNode,
} from '@/lib/utils/scenario/graph/layout';

/** Back to front: the story thread, relations, mentions. */
export function GraphEdges({
    graph,
    byId,
    view: { selection, selectedId, showSequence },
    lit,
}: {
    graph: PositionedGraph;
    byId: ReadonlyMap<string, PositionedNode>;
    view: GraphSceneView;
    /** Mentions of the selected node, else of the hovered one. */
    lit: ReadonlySet<string> | null;
}) {
    const t = useTranslations('scenarioGraph');

    return (
        <>
            {showSequence
                ? graph.sequence.map((edge) => {
                      const from = byId.get(edge.source);

                      const to = byId.get(edge.target);

                      if (!from || !to) return null;

                      return (
                          <GraphEdgeLine
                              key={edge.id}
                              edge={edge}
                              from={from}
                              to={to}
                              color={GRAPH_GOLD}
                              kind="sequence"
                              emphasis={
                                  selectedId &&
                                  !selection.nodes.has(edge.source) &&
                                  !selection.nodes.has(edge.target)
                                      ? 'dimmed'
                                      : undefined
                              }
                              secretLabel=""
                          />
                      );
                  })
                : null}
            {graph.relations.map((edge) => {
                const from = byId.get(edge.source);

                const to = byId.get(edge.target);

                if (!from || !to) return null;

                const touched = selection.edges.has(edge.id);

                return (
                    <GraphEdgeLine
                        key={edge.id}
                        edge={edge}
                        from={from}
                        to={to}
                        color={GRAPH_GOLD}
                        kind="relation"
                        emphasis={
                            selectedId && !touched
                                ? 'dimmed'
                                : touched
                                  ? 'highlighted'
                                  : undefined
                        }
                        secretLabel=""
                    />
                );
            })}
            {graph.edges.map((edge) => {
                const from = byId.get(edge.source);

                const to = byId.get(edge.target);

                if (!from || !to) return null;

                return (
                    <GraphEdgeLine
                        key={edge.id}
                        edge={edge}
                        from={from}
                        to={to}
                        color={
                            to.type
                                ? GRAPH_TYPE_STYLE[to.type].color
                                : 'currentColor'
                        }
                        emphasis={
                            selectedId && !selection.edges.has(edge.id)
                                ? 'dimmed'
                                : lit?.has(edge.id)
                                  ? 'highlighted'
                                  : undefined
                        }
                        secretLabel={t('graph.secretEdge')}
                    />
                );
            })}
        </>
    );
}
