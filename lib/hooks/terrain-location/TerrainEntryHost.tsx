'use client';

import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';

import type { useTerrainEntryFlow } from './useTerrainEntryFlow';

type EntryArgs = Parameters<typeof useTerrainEntryFlow>[0];

export type EntryKind = 'paint' | 'generate';

export interface EntrySessionState {
    key: number;
    args: EntryArgs;
    kind: EntryKind;
}

interface HostValue {
    session: EntrySessionState | null;
    start(args: EntryArgs, kind: EntryKind): void;
    end(): void;
}

const HostContext = createContext<HostValue | null>(null);

/** Owns the world/location terrain editor session at page level so closing the panel or dialog that started it never unmounts it. */
export function TerrainEntryHostProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<EntrySessionState | null>(null);

    const counter = useRef(0);

    const activeRef = useRef(false);

    const start = useCallback((args: EntryArgs, kind: EntryKind) => {
        if (activeRef.current) return;

        activeRef.current = true;
        setSession({ key: ++counter.current, args, kind });
    }, []);

    const end = useCallback(() => {
        activeRef.current = false;
        setSession(null);
    }, []);

    const value = useMemo(() => ({ session, start, end }), [session, start, end]);

    return <HostContext.Provider value={value}>{children}</HostContext.Provider>;
}

function useHost() {
    const host = useContext(HostContext);

    if (!host) throw new Error('useTerrainEntryHost requires TerrainEntryHostProvider');

    return host;
}

export function useTerrainEntryHost() {
    const { session, start } = useHost();

    return { start, active: !!session };
}

export function useTerrainEntrySession() {
    const { session, end } = useHost();

    return { session, end };
}
