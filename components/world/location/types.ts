import type { ReactNode } from 'react';

/** DM-only tab content injected by the editor; absent for players and nested pages. */
export interface LocationDmTabs {
    notes: ReactNode;
    settings: ReactNode;
}
