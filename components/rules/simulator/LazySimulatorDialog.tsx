'use client';

import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';

/** Render it only once the DM asks: the code and the texts load on mount */
export const LazySimulatorDialog = onDemand('rulesSimulator', () =>
    import('./SimulatorDialog').then((m) => m.SimulatorDialog)
);
