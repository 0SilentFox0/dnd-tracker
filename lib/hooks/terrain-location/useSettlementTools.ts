'use client';

import { useCallback, useRef, useState } from 'react';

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

export interface SettlementTools {
    state: SettlementToolState;
    set(patch: Partial<SettlementToolState>): void;
    /** Pointer handlers read the latest value synchronously, between renders. */
    ref: { readonly current: SettlementToolState };
    ghost: SettlementGhost | null;
    setGhost(g: SettlementGhost | null): void;
    status: PlaceReason | null;
    setStatus(r: PlaceReason | null): void;
}

export function useSettlementTools(): SettlementTools {
    const [state, setState] = useState(DEFAULT_SETTLEMENT_TOOL_STATE);

    const ref = useRef(state);

    const [ghost, setGhostState] = useState<SettlementGhost | null>(null);

    const [status, setStatus] = useState<PlaceReason | null>(null);

    const set = useCallback((patch: Partial<SettlementToolState>) => {
        const next = { ...ref.current, ...patch };

        ref.current = next;
        setState(next);
    }, []);

    const setGhost = useCallback((g: SettlementGhost | null) => {
        setGhostState(g);
        setStatus(g?.reason ?? null);
    }, []);

    return { state, set, ref, ghost, setGhost, status, setStatus };
}
