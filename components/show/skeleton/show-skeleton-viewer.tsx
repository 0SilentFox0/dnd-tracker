'use client';

import { createContext, type ReactNode, useContext } from 'react';

const ViewerContext = createContext(false);

/** Lets the route's loading skeleton know (from the server layout) whether the viewer gets the DM console */
export function ShowSkeletonViewer({
    isDM,
    children,
}: {
    isDM: boolean;
    children: ReactNode;
}) {
    return (
        <ViewerContext.Provider value={isDM}>{children}</ViewerContext.Provider>
    );
}

export const useShowSkeletonIsDM = () => useContext(ViewerContext);
