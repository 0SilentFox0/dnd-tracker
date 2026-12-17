'use client';

import { useCallback } from 'react';

import { createStorageValue, useIsMobile, useStorageValue } from '@/lib/hooks/common';
import { resolveDockMode } from '@/lib/utils/call/dock';
import type { CallDockMode, CallDockVariant } from '@/types/call';

type Stored = Partial<Record<CallDockVariant, CallDockMode>>;

const EMPTY: Stored = {};

const store = createStorageValue<Stored>('call-dock-mode', EMPTY, {
    parse: (raw) => {
        try {
            const value = raw ? JSON.parse(raw) : null;

            return value && typeof value === 'object' ? (value as Stored) : EMPTY;
        } catch {
            return EMPTY;
        }
    },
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
