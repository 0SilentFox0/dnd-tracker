'use client';

import { createContext, type ReactNode, useContext } from 'react';

type Viewer = { isDM: boolean; campaignId: string | null };

const ViewerContext = createContext<Viewer>({ isDM: false, campaignId: null });

/** Lets the route's loading skeleton know (from the server layout) whether the viewer gets the DM console */
export function ShowSkeletonViewer({
    isDM,
    campaignId = null,
    children,
}: {
    isDM: boolean;
    campaignId?: string | null;
    children: ReactNode;
}) {
    return (
        <ViewerContext.Provider value={{ isDM, campaignId }}>
            {children}
        </ViewerContext.Provider>
    );
}

export const useShowSkeletonViewer = () => useContext(ViewerContext);
