'use client';

import type { ReactNode } from 'react';
import { createContext, useContext } from 'react';

const DemoCopyContext = createContext(false);

export function DemoCopyProvider({
    value,
    children,
}: {
    value: boolean;
    children: ReactNode;
}) {
    return (
        <DemoCopyContext.Provider value={value}>
            {children}
        </DemoCopyContext.Provider>
    );
}

export const useIsDemoCopy = () => useContext(DemoCopyContext);
