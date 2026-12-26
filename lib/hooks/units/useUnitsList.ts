'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useGroupLabel } from './useGroupLabel';
import {
    useDeleteAllUnits,
    useDeleteUnit,
    useUnitRows,
    useUpdateUnit,
} from './useUnits';

import {
    useCampaignRules,
    useCampaignSystemSelection,
} from '@/lib/hooks/campaigns';
import {
    SEARCH_DEBOUNCE_MS,
    useDebouncedValue,
    useLeavingIds,
} from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { groupUnitsByRace, raceChips } from '@/lib/utils/units/group-units';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';
import type { Race } from '@/types/content/races';
import type { Unit } from '@/types/content/units';

// stable default: a fresh [] each render would re-run memos while races load
const NO_RACES: Race[] = [];

export function useUnitsList(campaignId: string, initialUnits: UnitListRow[]) {
    const { data: units = initialUnits, isLoading } = useUnitRows(
        campaignId,
        initialUnits
    );

    const { data: races = NO_RACES } = useRaces(campaignId);

    const { data: rules } = useCampaignRules(campaignId);

    const selection = useCampaignSystemSelection(campaignId);

    const appearances = rules?.encounters?.unitGroups;

    const deleteAll = useDeleteAllUnits(campaignId);

    const tc = useTranslations('common');

    const deleteOne = useDeleteUnit(campaignId, tc('confirm.failed'));

    const update = useUpdateUnit(campaignId, tc('confirm.failed'));

    const [query, setQuery] = useState('');

    const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

    const [raceFilter, setRaceFilter] = useState<string[]>([]);

    const labelOf = useGroupLabel();

    const allGroups = useMemo(
        () => groupUnitsByRace(units, races, '', appearances),
        [units, races, appearances]
    );

    const found = useMemo(
        () => groupUnitsByRace(units, races, debouncedQuery, appearances),
        [units, races, debouncedQuery, appearances]
    );

    const activeRaceFilter = raceFilter.filter((key) =>
        allGroups.some((group) => group.key === key)
    );

    const groups =
        activeRaceFilter.length > 0
            ? found.filter((g) => activeRaceFilter.includes(g.key))
            : found;

    const toggleRace = (key: string) =>
        setRaceFilter((current) =>
            current.includes(key)
                ? current.filter((k) => k !== key)
                : [...current, key]
        );

    const removeAll = () => deleteAll.mutateAsync();

    const { ids: leavingIds, guard } = useLeavingIds();

    const { mutateAsync: removeUnit } = deleteOne;

    const deleteUnit = useCallback(
        (unitId: string) =>
            void guard(unitId, () => removeUnit(unitId)).catch(() => {}),
        [guard, removeUnit]
    );

    const { mutate: updateUnit } = update;

    const drop = useCallback(
        (unitId: string, data: Partial<Unit>) => updateUnit({ unitId, data }),
        [updateUnit]
    );

    return {
        units,
        isLoading,
        leavingIds,
        system: selection && ruleSystemOf({ system: selection }),
        view: { groups, chips: raceChips(allGroups, labelOf) },
        filter: {
            query,
            search: setQuery,
            raceFilter: activeRaceFilter,
            toggleRace,
        },
        actions: {
            deleteUnit,
            removeAll,
            drop,
        },
    };
}
