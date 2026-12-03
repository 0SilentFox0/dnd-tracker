'use client';

import { useCallback, useState } from 'react';

import { useEscape } from '@/lib/hooks/common';

export function useMapPlacing(isDM: boolean, modeToolActive: boolean) {
    const [placingOn, setPlacingOn] = useState(false);

    const [placingId, setPlacingId] = useState<string | null>(null);

    const stopPlacing = useCallback(() => {
        setPlacingOn(false);
        setPlacingId(null);
    }, []);

    const placing = placingOn && isDM && !modeToolActive;

    useEscape(placing, stopPlacing, {
        target: 'window',
        preventDefault: false,
        skipHandled: false,
    });

    return { placing, placingId, setPlacingOn, setPlacingId, stopPlacing };
}
