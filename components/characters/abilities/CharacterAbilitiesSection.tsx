'use client';

import { systemUiOf } from '@/components/systems';
import type { AbilityFieldProps } from '@/components/systems/types';
import { useCampaignRules } from '@/lib/hooks/campaigns';

/** Fields the active modules add to the hero's abilities; nothing without such a module */
export function CharacterAbilitiesSection(props: AbilityFieldProps) {
    const { data: rules } = useCampaignRules(props.campaignId);

    if (!rules) return null;

    const fields = systemUiOf(rules.system.key, rules.system.modules).forms
        ?.abilityFields;

    if (!fields?.length) return null;

    return (
        <div className="w-full space-y-4">
            {fields.map((Field, i) => (
                <Field key={i} {...props} />
            ))}
        </div>
    );
}
