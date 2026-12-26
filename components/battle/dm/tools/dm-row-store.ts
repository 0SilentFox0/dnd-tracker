'use client';

import { useEffect, useSyncExternalStore } from 'react';

import type { DmParticipantActions } from '@/lib/hooks/battle';

// DmPanel owns the dialogs the row actions open; the token bubble reads the same handlers
let current: DmParticipantActions | null = null;

const listeners = new Set<() => void>();

const publish = (row: DmParticipantActions | null) => {
    current = row;

    listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};

export const useDmRow = () =>
    useSyncExternalStore(
        subscribe,
        () => current,
        () => null
    );

export function usePublishDmRow(row: DmParticipantActions) {
    useEffect(() => {
        publish(row);
    }, [row]);

    useEffect(() => () => publish(null), []);
}
