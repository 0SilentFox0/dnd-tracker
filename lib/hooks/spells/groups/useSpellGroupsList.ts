'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { useSearch } from '@/lib/hooks/common';
import { useSpellGroups } from '@/lib/hooks/spells/useSpells';
import { spellGroupCatalogStats } from '@/lib/utils/spells/group-catalog-stats';
import type { SpellGroup } from '@/types/content/spells';

const groupFields = (group: SpellGroup) => [group.name];

export function useSpellGroupsList(campaignId: string) {
    const router = useRouter();

    const query = useSpellGroups(campaignId);

    const all = useMemo(() => query.data ?? [], [query.data]);

    const search = useSearch(all, groupFields);

    const stats = useMemo(() => spellGroupCatalogStats(all), [all]);

    return {
        groups: search.items,
        all,
        stats,
        search,
        isLoading: query.isLoading,
        openGroup: (groupId: string) =>
            router.push(`/campaigns/${campaignId}/dm/spell-groups/${groupId}`),
    };
}
