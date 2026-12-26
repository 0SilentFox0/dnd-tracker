'use client';

import { useArtifactSetsList } from './useArtifactSets';

import { loadStateOf, useSearch } from '@/lib/hooks/common';
import type { ArtifactSetRow } from '@/systems/artifactsets/types';

const EMPTY_SETS: ArtifactSetRow[] = [];

const setFields = (set: ArtifactSetRow) => [set.name];

export function useArtifactSetsPage(campaignId: string) {
    const query = useArtifactSetsList(campaignId);

    const sets = query.data ?? EMPTY_SETS;

    const search = useSearch(sets, setFields);

    return {
        sets: search.items,
        total: sets.length,
        search,
        ...loadStateOf(query),
    };
}
