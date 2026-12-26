'use client';

import { useCallback, useState } from 'react';

import { GRAPH_SMALL_ENTITY_LIMIT } from '@/lib/constants/campaign/scenario-graph';
import { defaultFilters } from '@/lib/utils/scenario/graph/model';
import type { GraphFilters } from '@/lib/utils/scenario/graph/types';
import type { ScenarioIndex } from '@/types/campaign/scenario';

/** A small graph opens with everything shown; decided once, when the index arrives. */
export function useGraphFilters(index: ScenarioIndex | undefined) {
    const [filters, setFilters] = useState<GraphFilters>(defaultFilters);

    const [leavesAutoSet, setLeavesAutoSet] = useState(false);

    if (index && !leavesAutoSet) {
        setLeavesAutoSet(true);

        if (index.entities.length <= GRAPH_SMALL_ENTITY_LIMIT)
            setFilters((f) => ({ ...f, showAll: true, showLeaves: true }));
    }

    const patch = useCallback(
        (next: Partial<GraphFilters>) =>
            setFilters((f) => ({ ...f, ...next })),
        []
    );

    return { filters, patch };
}
