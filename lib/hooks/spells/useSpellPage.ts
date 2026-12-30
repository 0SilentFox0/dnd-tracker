'use client';

import { useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { useSpellProfile } from './useSpellProfile';
import { useMoveSpellToGroup, useSpell, useSpellGroups } from './useSpells';

import { useSystemLimits } from '@/lib/hooks/systems/useSystemLimits';
// deep import: the units barrel imports the spells barrel (cycle)
import { useUnitsKnowingSpell } from '@/lib/hooks/units/useUnitsKnowingSpell';
import { spellCardModel } from '@/lib/utils/spells/card-model';
import { spellFlowModel } from '@/lib/utils/spells/flow-model';

export function useSpellPage(campaignId: string, spellId: string) {
    const query = useSpell(campaignId, spellId);

    const profile = useSpellProfile(campaignId, spellId);

    const { data: groups = [] } = useSpellGroups(campaignId);

    const { data: knownBy = [] } = useUnitsKnowingSpell(campaignId, spellId);

    const tc = useTranslations('common');

    const { mutate: move } = useMoveSpellToGroup(campaignId, tc('confirm.failed'));

    const spell = query.data;

    const card = useMemo(() => (spell ? spellCardModel(spell) : null), [spell]);

    const maxRank = useSystemLimits(campaignId).spellRank.max;

    const flow = useMemo(
        () => (spell ? spellFlowModel(spell, maxRank) : null),
        [spell, maxRank]
    );

    const moveToGroup = useCallback(
        (id: string, groupId: string | null) =>
            move({ spellId: id, groupId }),
        [move]
    );

    const base = `/campaigns/${campaignId}/dm`;

    const hrefs = useMemo(
        () => ({
            list: `${base}/spells`,
            edit: `${base}/spells/${spellId}/edit`,
            print: `${base}/print/spells?spell=${spellId}`,
            unit: (unitId: string) => `${base}/units/${unitId}`,
        }),
        [base, spellId]
    );

    return {
        query,
        card,
        flow,
        groups,
        knownBy,
        hrefs,
        profile,
        actions: { moveToGroup },
    };
}
