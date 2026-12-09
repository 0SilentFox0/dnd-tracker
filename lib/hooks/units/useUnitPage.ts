'use client';

import { useMemo } from 'react';

import { useUnitProfile } from './useUnitProfile';
import { useUnit } from './useUnits';
import { useUnitSpellIndex } from './useUnitSpellIndex';

import { unitPageModel } from '@/lib/utils/units/page-model';

export function useUnitPage(campaignId: string, unitId: string) {
    const query = useUnit(campaignId, unitId);

    const unit = query.data;

    const model = useMemo(() => (unit ? unitPageModel(unit) : null), [unit]);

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
