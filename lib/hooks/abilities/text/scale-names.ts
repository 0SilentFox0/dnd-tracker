'use client';

import { createContext } from 'react';

import type { Scale } from '@/lib/utils/rules/scales/schema';

export const ScaleNamesContext = createContext<{
    scales: readonly Scale[];
    conditions?: readonly { key: string; name: string }[];
    /** Called by the first reader of ability text, so a page without it loads no rules */
    want: () => void;
}>({ scales: [], want: () => undefined });
