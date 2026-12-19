'use client';

import { useCallback, useRef, useState, useSyncExternalStore } from 'react';

import type { SettlementGhost } from '@/lib/utils/canvas/terrain/settlement/ghost';
import type { PlaceOptions } from '@/lib/utils/terrain/settlement/edit/bundle';
import type { PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import type { PlaceReason } from '@/lib/utils/terrain/settlement/edit/validate';

export interface SettlementToolState extends PlaceOptions {
    brush: PaletteId;
    mode: 'click' | 'group';
    vseed: number;
    eraseTrees: boolean;
    eraseRoads: boolean;
    eraseFields: boolean;
}

export const DEFAULT_SETTLEMENT_TOOL_STATE: SettlementToolState = {
    brush: 'mix',
    mode: 'click',
    vseed: 1,
    dens: 0.55,
    rad: 70,
    size: 1,
    rot: 0,
    yards: true,
    roof: 'auto',
    shape: 'auto',
    road: 'dirt',
    eraseTrees: true,
    eraseRoads: false,
    eraseFields: false,
};

/** The ghost changes on every hover frame, so it lives outside React state and only the overlay subscribes. */
export interface GhostStore {
    get(): SettlementGhost | null;
    set(g: SettlementGhost | null): void;
    subscribe(listener: () => void): () => void;
}

export function createGhostStore(): GhostStore {
    let value: SettlementGhost | null = null;

    const listeners = new Set<() => void>();

    return {
        get: () => value,
        set(g) {
            if (g === value) return;

            value = g;
            listeners.forEach((l) => l());
        },
        subscribe(l) {
            listeners.add(l);

            return () => void listeners.delete(l);
        },
    };
}

export const useSettlementGhost = (store: GhostStore): SettlementGhost | null => useSyncExternalStore(store.subscribe, store.get, () => null);

export interface SettlementTools {
    state: SettlementToolState;
    set(patch: Partial<SettlementToolState>): void;
    /** Pointer handlers read the latest value synchronously, between renders. */
    ref: { readonly current: SettlementToolState };
    ghostStore: GhostStore;
    setGhost(g: SettlementGhost | null): void;
    status: PlaceReason | null;
    setStatus(r: PlaceReason | null): void;
}

export function useSettlementTools(): SettlementTools {
    const [state, setState] = useState(DEFAULT_SETTLEMENT_TOOL_STATE);

    const ref = useRef(state);

    const [ghostStore] = useState(createGhostStore);

    const [status, setStatus] = useState<PlaceReason | null>(null);

    const set = useCallback((patch: Partial<SettlementToolState>) => {
        const next = { ...ref.current, ...patch };

        ref.current = next;
        setState(next);
    }, []);

    const setGhost = useCallback((g: SettlementGhost | null) => {
        ghostStore.set(g);
        setStatus(g?.reason ?? null);
    }, [ghostStore]);

    return { state, set, ref, ghostStore, setGhost, status, setStatus };
}
