import { useEffect, useEffectEvent, useRef } from 'react';

import { useCampaignRules } from '@/lib/hooks/campaigns';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';
import { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';

const FORM_DEFAULT = defaultCharacterFormData.combatStats.initiative;

interface InitiativeField {
    data: { initiative: number };
    set: (field: 'initiative', value: number) => void;
}

/** A new hero starts from the lowest initiative of the campaign, like the hero of a player's draft */
export function useStartInitiative(
    campaignId: string,
    { data: { initiative }, set }: InitiativeField
) {
    const { data: rules } = useCampaignRules(campaignId);

    const start = rules && heroInitiativeRange(rules).min;

    const applied = useRef(false);

    const apply = useEffectEvent((value: number) => {
        if (applied.current) return;

        applied.current = true;

        if (initiative === FORM_DEFAULT && value !== initiative)
            set('initiative', value);
    });

    useEffect(() => {
        if (start !== undefined) apply(start);
    }, [start]);
}
