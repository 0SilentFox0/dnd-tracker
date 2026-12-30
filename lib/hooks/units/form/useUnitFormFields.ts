'use client';

import { useMemo, useState } from 'react';

import { useAbilityValidity } from '@/lib/hooks/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRaces } from '@/lib/hooks/races';
import { useSpellRefs } from '@/lib/hooks/spells';
import { useRuleSystem } from '@/lib/hooks/systems';
import { encounterBudgetOf } from '@/lib/utils/battle/balance/xp-budget';
import { byName } from '@/lib/utils/common/format/text';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { rebaseForm } from '@/lib/utils/content/rebase-form';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import { limitOf } from '@/lib/utils/rules/systems/limits';
import type { Unit } from '@/types/content/units';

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

    const [touched, setTouched] = useState(false);

    const [written, setWritten] = useState<Partial<Unit>>();

    const dirty = touched && !(written && jsonEqual(formData, written));

    const abilities = useAbilityValidity();

    const races = useMemo(() => [...(rawRaces ?? [])].sort(byName), [rawRaces]);

    const race = races.find((r) => r.id === formData.raceId) ?? null;

    const change = (updates: Partial<Unit>) => {
        setTouched(true);
        setFormData((prev) => ({ ...prev, ...updates }));
    };

    const rebase = (next: Partial<Unit>) => {
        setWritten(next);
        setFormData((current) => rebaseForm(current, formData, next));
    };

    return {
        form: { data: formData, set: setFormData, change, rebase, dirty },
        options: {
            races,
            race,
            spells,
            monsterStats,
            system,
            modules: rules?.system.modules,
            systemDef,
            scales: rules?.scales?.list ?? [],
            limits: {
                unitLevel: limitOf(rules, 'unitLevel'),
                spellRank: limitOf(rules, 'spellRank'),
                dc: limitOf(rules, 'dc', { min: 5, max: 30 }),
            },
        },
        abilities,
    };
}

export type UnitFormFieldsState = ReturnType<typeof useUnitFormFields>;
