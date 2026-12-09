'use client';

import type { ReactNode } from 'react';
import { createContext, useContext } from 'react';

const ContentAccessContext = createContext(true);

/** `canEdit` is false for players browsing the libraries read-only. */
export function ContentAccessProvider({
    canEdit,
    children,
}: {
    canEdit: boolean;
    children: ReactNode;
}) {
    return (
        <ContentAccessContext.Provider value={canEdit}>
            {children}
        </ContentAccessContext.Provider>
    );
}

export const useCanEditContent = () => useContext(ContentAccessContext);
