'use client';

import { type ReactNode, useCallback, useMemo, useState } from 'react';

import { ScaleNamesContext } from '@/lib/hooks/abilities/text';
import { useCampaignConditions, useCampaignScales } from '@/lib/hooks/campaigns';

export function ScaleNamesProvider({
    campaignId,
    children,
}: {
    campaignId: string;
    children: ReactNode;
}) {
    const [wanted, setWanted] = useState(false);

    const scales = useCampaignScales(wanted ? campaignId : '');

    const conditions = useCampaignConditions(wanted ? campaignId : '');

    const want = useCallback(() => setWanted(true), []);

    const value = useMemo(
        () => ({ scales, conditions, want }),
        [scales, conditions, want]
    );

    return (
        <ScaleNamesContext.Provider value={value}>
            {children}
        </ScaleNamesContext.Provider>
    );
}
