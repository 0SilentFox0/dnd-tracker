'use client';

import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';

/** Render it only once the DM asks: the code and the texts load on mount */
export const LazySimulatorWindow = onDemand('rulesSimulator', () =>
    import('./SimulatorWindow').then((m) => m.SimulatorWindow)
);
