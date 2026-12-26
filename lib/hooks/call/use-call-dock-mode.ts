'use client';

import { useCallback } from 'react';

import { createStorageValue, useIsMobile, useStorageValue } from '@/lib/hooks/common';
import { resolveDockMode } from '@/lib/utils/call/dock';
import type { CallDockMode, CallDockVariant } from '@/types/media/call';

type Stored = Partial<Record<CallDockVariant, CallDockMode>>;

const EMPTY: Stored = {};

const MODES: readonly CallDockMode[] = ['collapsed', 'speaker', 'strip'];

const parseStored = (raw: string | null): Stored => {
    if (!raw) return EMPTY;

    let value: unknown;

    try {
        value = JSON.parse(raw);
    } catch {
        return EMPTY;
    }

    if (typeof value !== 'object' || value === null) return EMPTY;

    const entries = Object.entries(value).filter(([, mode]) =>
        MODES.includes(mode as CallDockMode)
    );

    return entries.length ? (Object.fromEntries(entries) as Stored) : EMPTY;
};

const store = createStorageValue<Stored>('call-dock-mode', EMPTY, {
    parse: parseStored,
    serialize: (v) => JSON.stringify(v),
});

export function useCallDockMode(
    variant: CallDockVariant
): [CallDockMode, (mode: CallDockMode) => void] {
    const stored = useStorageValue(store, EMPTY);

    const isPhone = useIsMobile();

    const setMode = useCallback(
        (mode: CallDockMode) => store.set({ ...store.get(), [variant]: mode }),
        [variant]
    );

    return [resolveDockMode(variant, stored, isPhone), setMode];
}
