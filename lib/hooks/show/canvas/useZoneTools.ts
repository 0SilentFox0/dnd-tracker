'use client';

import { useCallback, useMemo, useState } from 'react';

import type { Point } from './layer-gestures';
import type { ZoneDraftState } from './zone-gestures';

import { useReducedMotion } from '@/lib/hooks/common';
import type { Zone, ZoneShape } from '@/types/media/show-layers';

export type ZonePicker = { at: Point; zone?: Zone };

export interface ZoneTools {
    shape: ZoneShape;
    setShape(s: ZoneShape): void;
    draft: ZoneDraftState | null;
    setDraft(d: ZoneDraftState | null): void;
    picker: ZonePicker | null;
    openPicker(p: ZonePicker | null): void;
    animate: boolean;
    toggleAnimate(): void;
    canAnimate: boolean;
    reset(): void;
}

interface Scoped {
    slideId: string | null;
    draft: ZoneDraftState | null;
    picker: ZonePicker | null;
}

export function useZoneTools(slideId: string | null): ZoneTools {
    const reduced = useReducedMotion();

    const [shape, setShape] = useState<ZoneShape>('rect');

    const [on, setOn] = useState(false);

    const [state, setState] = useState<Scoped>({
        slideId,
        draft: null,
        picker: null,
    });

    const current = state.slideId === slideId ? state : null;

    const patch = useCallback(
        (p: Partial<Pick<Scoped, 'draft' | 'picker'>>) =>
            setState((prev) => ({
                slideId,
                draft: prev.slideId === slideId ? prev.draft : null,
                picker: prev.slideId === slideId ? prev.picker : null,
                ...p,
            })),
        [slideId]
    );

    const setDraft = useCallback((draft: ZoneDraftState | null) => patch({ draft }), [patch]);

    const openPicker = useCallback((picker: ZonePicker | null) => patch({ picker }), [patch]);

    const reset = useCallback(() => patch({ draft: null, picker: null }), [patch]);

    const setShapeAndReset = useCallback(
        (s: ZoneShape) => {
            setShape(s);
            patch({ draft: null });
        },
        [patch]
    );

    const toggleAnimate = useCallback(() => {
        if (!reduced) setOn((v) => !v);
    }, [reduced]);

    return useMemo(
        () => ({
            shape,
            setShape: setShapeAndReset,
            draft: current?.draft ?? null,
            setDraft,
            picker: current?.picker ?? null,
            openPicker,
            animate: on && !reduced,
            toggleAnimate,
            canAnimate: !reduced,
            reset,
        }),
        [shape, current, setDraft, openPicker, setShapeAndReset, on, reduced, toggleAnimate, reset]
    );
}
