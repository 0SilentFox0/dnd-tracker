'use client';

import { useCallback, useMemo, useState } from 'react';

import type { LookToolState, LookToolStateValue } from './types';

import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';

const IDLE_LOOK_TOOL: LookToolStateValue = {
    tool: 'none',
    paint: { brush: 'cell', floor: DEFAULT_MAP_LOOK.floor },
    zoneFrom: null,
    pendingLight: null,
};

export function useLookToolState(): LookToolState {
    const [state, setState] = useState(IDLE_LOOK_TOOL);

    const open = useCallback<LookToolState['open']>(
        (next) => setState((s) => ({ ...s, zoneFrom: null, ...next })),
        []
    );

    const patch = useCallback<LookToolState['patch']>(
        (next) => setState((s) => ({ ...s, ...next })),
        []
    );

    return useMemo(() => ({ state, open, patch }), [state, open, patch]);
}
