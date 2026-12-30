'use client';

import dynamic from 'next/dynamic';

/** The conflict checks bring the ability engine, so they load after the first paint */
export const LazyConflictSummary = dynamic(
    () => import('./ConflictSummary').then((m) => m.ConflictSummary),
    { ssr: false }
);
