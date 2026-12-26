'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { isUngroupedKey } from '@/lib/constants/content/ungrouped';
import { useSearch } from '@/lib/hooks/common';
import {
    useDeleteAllSpells,
    useMoveSpellToGroup,
    useRemoveSpellFromGroup,
    useSpellGroups,
    useSpellRows,
} from '@/lib/hooks/spells/useSpells';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import {
    convertGroupedSpellsToArray,
    groupSpellsByGroupAndLevel,
} from '@/lib/utils/spells/spells';

const spellFields = (spell: SpellListRow) => [spell.name, spell.spellGroup?.name];

export function useSpellsList(campaignId: string) {
    const { data: spells = [], isLoading } = useSpellRows(campaignId);

    const { data: spellGroups = [] } = useSpellGroups(campaignId);

    const failed = useTranslations('common')('confirm.failed');

    const removeFromGroup = useRemoveSpellFromGroup(campaignId, failed);

    const moveToGroup = useMoveSpellToGroup(campaignId, failed);

    const deleteAll = useDeleteAllSpells(campaignId);

    const { mutate: removeSpellFromGroup } = removeFromGroup;

    const { mutate: moveSpellToGroup } = moveToGroup;

    const removeFromGroupAction = useCallback(
        (spellId: string) => removeSpellFromGroup(spellId),
        [removeSpellFromGroup]
    );

    const moveToGroupAction = useCallback(
        (spellId: string, groupId: string | null) =>
            moveSpellToGroup({ spellId, groupId }),
        [moveSpellToGroup]
    );

    const [listTag, setListTag] = useState<string | null>(null);

    const tags = useMemo(
        () =>
            [...new Set(spells.flatMap((s) => s.lists ?? []))].sort((a, b) =>
                a.localeCompare(b)
            ),
        [spells]
    );

    const tagged = useMemo(
        () =>
            listTag ? spells.filter((s) => s.lists?.includes(listTag)) : spells,
        [spells, listTag]
    );

    const search = useSearch(tagged, spellFields);

    const filtering = search.isActive || listTag !== null;

    const groups = useMemo(() => {
        const grouped = convertGroupedSpellsToArray(
            groupSpellsByGroupAndLevel(search.items)
        );

        if (filtering) return grouped;

        const present = new Set(grouped.map(([name]) => name));

        const empty = spellGroups
            .filter((g) => !present.has(g.name))
            .map((g) => [g.name, []] as [string, [number, SpellListRow[]][]]);

        return [...grouped, ...empty].sort(([a], [b]) =>
            isUngroupedKey(a) || isUngroupedKey(b)
                ? Number(isUngroupedKey(a)) - Number(isUngroupedKey(b))
                : a.localeCompare(b)
        );
    }, [search.items, spellGroups, filtering]);

    return {
        spells,
        isLoading,
        search,
        view: { groups, spellGroups },
        listFilter: { tags, value: listTag, set: setListTag },
        actions: {
            removeFromGroup: removeFromGroupAction,
            moveToGroup: moveToGroupAction,
            removeAll: () => deleteAll.mutateAsync(),
        },
    };
}
