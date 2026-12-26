'use client';

import { useCallback, useState } from 'react';

import type { MapFocus, MapPoint } from '@/types/campaign/world';

/** A chosen place lives as long as the view it was chosen on: another map or other eyes start whole. */
export function useMapFocus(view: string | null) {
    const [state, setState] = useState<{
        view: string | null;
        focus?: MapFocus;
    }>({ view });

    if (state.view !== view) setState({ view });

    const focusPoint = useCallback(
        (point: MapPoint, zoom?: number) =>
            setState((s) => ({
                ...s,
                focus: { point, seq: (s.focus?.seq ?? 0) + 1, zoom },
            })),
        []
    );

    return { focus: state.focus, focusPoint };
}
