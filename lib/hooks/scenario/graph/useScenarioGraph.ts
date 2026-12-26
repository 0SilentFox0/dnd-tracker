'use client';

import { useCallback, useDeferredValue, useMemo, useState } from 'react';

import { useGraphFilters } from './useGraphFilters';
import { useGraphFocus } from './useGraphFocus';
import { useGraphMatches } from './useGraphMatches';

import { GRAPH_WARN_NODES } from '@/lib/constants/campaign/scenario-graph';
import { useScenarioIndex } from '@/lib/hooks/scenario/useScenarioIndex';
import { matchesQuery } from '@/lib/utils/common/format/text-search';
import { graphSelection } from '@/lib/utils/scenario/graph/detail';
import {
    type GraphLayoutMode,
    layoutGraph,
} from '@/lib/utils/scenario/graph/layout';
import { buildGraphList } from '@/lib/utils/scenario/graph/list';
import {
    buildGraphModel,
    egoModel,
    entityNodeId,
    searchMatches,
} from '@/lib/utils/scenario/graph/model';

export function useScenarioGraph(campaignId: string) {
    const {
        data: index,
        isLoading,
        isError,
        refetch,
    } = useScenarioIndex(campaignId);

    const { filters, patch: patchFilters } = useGraphFilters(index);

    const [query, setQueryState] = useState('');

    const [showSequence, setShowSequence] = useState(true);

    const [layoutMode, setLayoutMode] = useState<GraphLayoutMode>('free');

    const [egoId, setEgoId] = useState<string | null>(null);

    const { selectedId, focus, picked, select, focusNode, pick } =
        useGraphFocus();

    const deferredQuery = useDeferredValue(query);

    const forcedKey = useMemo(() => {
        if (!index || !deferredQuery.trim()) return '';

        return index.entities
            .filter((e) => matchesQuery([e.label], deferredQuery))
            .map((e) => entityNodeId(e.type, e.id))
            .join('\n');
    }, [index, deferredQuery]);

    const forced = useMemo(
        () => new Set([...(forcedKey ? forcedKey.split('\n') : []), ...picked]),
        [forcedKey, picked]
    );

    const model = useMemo(
        () =>
            index ? buildGraphModel(index, filters, undefined, forced) : null,
        [index, filters, forced]
    );

    const viewModel = useMemo(
        () => (model && egoId ? egoModel(model, egoId) : model),
        [model, egoId]
    );

    const graph = useMemo(
        () => (viewModel ? layoutGraph(viewModel, 1, layoutMode) : null),
        [viewModel, layoutMode]
    );

    const matches = useMemo(
        () => (viewModel ? searchMatches(viewModel, deferredQuery) : []),
        [viewModel, deferredQuery]
    );

    const list = useMemo(
        () => (index ? buildGraphList(index, filters, deferredQuery) : []),
        [index, filters, deferredQuery]
    );

    const selection = useMemo(
        () => graphSelection(viewModel, graph, selectedId),
        [viewModel, graph, selectedId]
    );

    const setEgo = useCallback(
        (on: boolean) => setEgoId(on ? selectedId : null),
        [selectedId]
    );

    const {
        index: matchIndex,
        next: nextMatch,
        restart: restartMatches,
    } = useGraphMatches(matches, selectedId, focusNode);

    const setQuery = useCallback(
        (q: string) => {
            setQueryState(q);
            restartMatches();
        },
        [restartMatches]
    );

    return {
        state: {
            isLoading,
            isError,
            isEmpty: !!index && index.scenes.length === 0,
            graph,
            showSequence,
            layoutMode,
            isEgo: !!egoId && viewModel !== model,
            list,
            focus,
            filters,
            query,
            selectedId: selection.detail ? selectedId : null,
            matches,
            matchIndex,
            truncated: model?.truncated ?? 0,
            collapsedLeaves: model?.collapsedLeaves ?? 0,
            entityTotal: model?.entityTotal ?? 0,
            overLimit: (model?.nodes.length ?? 0) > GRAPH_WARN_NODES,
            counts: index?.counts ?? null,
        },
        set: {
            filters: patchFilters,
            query: setQuery,
            selected: select,
            focus: focusNode,
            pick,
            ego: setEgo,
            layout: setLayoutMode,
            sequence: setShowSequence,
            nextMatch,
            retry: () => void refetch(),
        },
        selection,
    };
}
