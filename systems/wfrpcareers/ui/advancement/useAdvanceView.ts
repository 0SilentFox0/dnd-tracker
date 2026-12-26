'use client';

import { useState } from 'react';

import { useDebouncedValue } from '@/lib/hooks/common';
import { matchesQuery } from '@/lib/utils/common/format/text-search';

export const ADVANCE_FILTERS = [
    'all',
    'affordable',
    'inCareer',
    'bought',
] as const;

export const SKILL_GROUPS = ['kind', 'characteristic', 'none'] as const;

export type AdvanceFilter = (typeof ADVANCE_FILTERS)[number];

export type SkillGroup = (typeof SKILL_GROUPS)[number];

export interface ViewRow {
    texts: (string | null | undefined)[];
    cost: number | null;
    outOfCareer?: number | null;
    bought: boolean;
}

export interface AdvanceView {
    query: string;
    setQuery: (value: string) => void;
    filter: AdvanceFilter;
    setFilter: (value: AdvanceFilter) => void;
    group: SkillGroup;
    setGroup: (value: SkillGroup) => void;
    isNarrowed: boolean;
    keep: (row: ViewRow, available: number) => boolean;
}

export function useAdvanceView(): AdvanceView {
    const [query, setQuery] = useState('');

    const [filter, setFilter] = useState<AdvanceFilter>('all');

    const [group, setGroup] = useState<SkillGroup>('kind');

    const debounced = useDebouncedValue(query, 200);

    const keep = (row: ViewRow, available: number) => {
        if (!matchesQuery(row.texts, debounced)) return false;

        if (filter === 'affordable')
            return row.cost !== null && row.cost <= available;

        if (filter === 'inCareer') return !row.outOfCareer;

        if (filter === 'bought') return row.bought;

        return true;
    };

    return {
        query,
        setQuery,
        filter,
        setFilter,
        group,
        setGroup,
        isNarrowed: debounced.trim() !== '' || filter !== 'all',
        keep,
    };
}
