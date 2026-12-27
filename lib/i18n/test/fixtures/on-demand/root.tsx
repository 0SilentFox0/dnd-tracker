'use client';

import { Plain } from './plain';

import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';

const Lazy = onDemand('battle', () =>
    import('./lazy').then((m) => m.Lazy)
);

export function Root() {
    return (
        <>
            <Plain />
            <Lazy />
        </>
    );
}
