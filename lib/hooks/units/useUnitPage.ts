'use client';

import { useMemo } from 'react';

import { useUnitProfile } from './useUnitProfile';
import { useUnit } from './useUnits';
import { useUnitSpellIndex } from './useUnitSpellIndex';

import { useCampaignScales } from '@/lib/hooks/campaigns';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { unitPageModel } from '@/lib/utils/units/view/page-model';

export function useUnitPage(
    campaignId: string,
    unitId: string,
    system: SystemSelection
) {
    const query = useUnit(campaignId, unitId);

    const unit = query.data;

    const rules = ruleSystemOf({ system });

    const scales = useCampaignScales(campaignId);

    const model = useMemo(
        () => (unit ? unitPageModel(unit, rules, scales) : null),
        [unit, rules, scales]
    );

    const profile = useUnitProfile(campaignId, unitId);

    const lookup = useUnitSpellIndex(campaignId, model?.magic?.spellIds ?? []);

    const base = `/campaigns/${campaignId}/dm`;

    const hrefs = useMemo(
        () => ({
            list: `${base}/units`,
            edit: `${base}/units/${unitId}/edit`,
            spell: (spellId: string) => `${base}/spells/${spellId}`,
        }),
        [base, unitId]
    );

    return { query, model, lookup, hrefs, profile };
}
