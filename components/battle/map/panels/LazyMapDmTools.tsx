'use client';

import dynamic from 'next/dynamic';

// the DM's palettes, brushes and their pickers never load for a player
export const MapDmTools = dynamic(
    () => import('./MapDmTools').then((m) => m.MapDmTools),
    { ssr: false }
);
