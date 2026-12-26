'use client';

import { useMemo, useState } from 'react';

import { useAbilityValidity } from '@/lib/hooks/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRaces } from '@/lib/hooks/races';
import { useSpellRefs } from '@/lib/hooks/spells';
import { useRuleSystem } from '@/lib/hooks/systems';
import { encounterBudgetOf } from '@/lib/utils/battle/balance/xp-budget';
import { byName } from '@/lib/utils/common/text';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import type { Unit } from '@/types/units';

export function useUnitFormFields(
    campaignId: string,
    initial: () => Partial<Unit>
) {
    const { data: rawRaces } = useRaces(campaignId);

    const { data: spells = [] } = useSpellRefs(campaignId);

    const { data: rules } = useCampaignRules(campaignId);

    const { key: system, system: systemDef } = useRuleSystem({ campaignId });

    const monsterStats =
        !!rules && (classesEnabled(rules) || !!encounterBudgetOf(rules));

    const [formData, setFormData] = useState<Partial<Unit>>(initial);

    const [dirty, setDirty] = useState(false);

    const abilities = useAbilityValidity();

    const races = useMemo(() => [...(rawRaces ?? [])].sort(byName), [rawRaces]);

    const race = races.find((r) => r.id === formData.raceId) ?? null;

    const change = (updates: Partial<Unit>) => {
        setDirty(true);
        setFormData((prev) => ({ ...prev, ...updates }));
    };

    return {
        form: { data: formData, set: setFormData, change, dirty },
        options: {
            races,
            race,
            spells,
            monsterStats,
            system,
            modules: rules?.system.modules,
            systemDef,
        },
        abilities,
    };
}

export type UnitFormFieldsState = ReturnType<typeof useUnitFormFields>;
