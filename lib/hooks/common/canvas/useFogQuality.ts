import { useSyncExternalStore } from 'react';

import { useCoarsePointer } from '@/lib/hooks/common/device/useCoarsePointer';
import { useIsMobile } from '@/lib/hooks/common/device/useIsMobile';
import { usePageHidden } from '@/lib/hooks/common/device/usePageHidden';
import { useReducedMotion } from '@/lib/hooks/common/device/useReducedMotion';

export type FogQuality = 'live' | 'still' | 'flat';

interface FogQualityInputs {
    reduced: boolean;
    hidden: boolean;
    compact: boolean;
    saveData?: boolean;
    memory?: number;
    cores?: number;
    effectiveType?: string;
}

export function fogQualityOf(i: FogQualityInputs): FogQuality {
    const slowLink = i.effectiveType === 'slow-2g' || i.effectiveType === '2g';

    const weak =
        (i.memory !== undefined && i.memory <= 2) ||
        (i.cores !== undefined && i.cores <= 2);

    if (i.saveData || slowLink || weak) return 'flat';

    const modest =
        (i.memory !== undefined && i.memory <= 4) ||
        (i.cores !== undefined && i.cores <= 4);

    if (i.reduced || i.hidden || (i.compact && modest)) return 'still';

    return 'live';
}

type Hints = Pick<
    FogQualityInputs,
    'saveData' | 'memory' | 'cores' | 'effectiveType'
>;

const NO_HINTS: Hints = {};

let hints: Hints | null = null;

function readHints(): Hints {
    if (hints) return hints;

    if (typeof navigator === 'undefined') return NO_HINTS;

    const nav = navigator as Navigator & {
        deviceMemory?: number;
        connection?: { saveData?: boolean; effectiveType?: string };
    };

    hints = {
        saveData: nav.connection?.saveData,
        memory: nav.deviceMemory,
        cores: nav.hardwareConcurrency,
        effectiveType: nav.connection?.effectiveType,
    };

    return hints;
}

const subscribeNone = () => () => {};

export function useFogCompact() {
    const mobile = useIsMobile();

    const coarse = useCoarsePointer();

    return mobile || coarse;
}

// `trackHidden: false` for callers that pause on visibilitychange themselves instead of re-rendering
export function useFogQuality({ trackHidden = true } = {}): FogQuality {
    const reduced = useReducedMotion();

    const pageHidden = usePageHidden();

    const hidden = trackHidden && pageHidden;

    const compact = useFogCompact();

    const device = useSyncExternalStore(
        subscribeNone,
        readHints,
        () => NO_HINTS
    );

    return fogQualityOf({ reduced, hidden, compact, ...device });
}
