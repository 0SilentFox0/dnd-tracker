'use client';

import { createContext, type ReactNode, useContext } from 'react';

import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

const CampaignSystemContext = createContext<SystemSelection | undefined>(
    undefined
);

export function CampaignSystemProvider({
    system,
    children,
}: {
    system: SystemSelection | undefined;
    children: ReactNode;
}) {
    return (
        <CampaignSystemContext.Provider value={system}>
            {children}
        </CampaignSystemContext.Provider>
    );
}

/** The system of the campaign the page belongs to; undefined outside a campaign */
export const usePageSystem = () => useContext(CampaignSystemContext);
