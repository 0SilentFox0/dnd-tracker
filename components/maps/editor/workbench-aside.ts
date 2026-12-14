'use client';

import { createContext, type RefObject, useContext } from 'react';

const NO_ASIDE: RefObject<HTMLElement | null> = { current: null };

export const WorkbenchAsideContext =
    createContext<RefObject<HTMLElement | null>>(NO_ASIDE);

export function useWorkbenchAside() {
    return useContext(WorkbenchAsideContext);
}
