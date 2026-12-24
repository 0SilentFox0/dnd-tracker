'use client';

import { type RefObject, useEffect, useRef } from 'react';

import type { useStampSelection } from './useStampSelection';

import { isTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';

interface Params {
    surfaceRef: RefObject<SVGElement | null>;
    selectMode: boolean;
    selectedId: string | null;
    selection: Pick<ReturnType<typeof useStampSelection>, 'onKey' | 'onWheel'>;
}

/** Hotkeys of the stamp tools and the wheel that scales the selected stamp. */
export function useStampInput({
    surfaceRef,
    selectMode,
    selectedId,
    selection: { onKey, onWheel },
}: Params) {
    const keyRef = useRef<(e: KeyboardEvent) => void>(() => undefined);

    useEffect(() => {
        keyRef.current = (e) =>
            void onKey(e, selectMode ? 'stamp-select' : 'stamp');
    }, [onKey, selectMode]);

    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (!isTerrainEditorOpen()) keyRef.current(e);
        };

        window.addEventListener('keydown', handler);

        return () => window.removeEventListener('keydown', handler);
    }, []);

    useEffect(() => {
        const el = surfaceRef.current;

        if (!el || !selectMode) return;

        const handler = (e: WheelEvent) => {
            if (!selectedId) return;

            e.stopPropagation();
            e.preventDefault();
            onWheel(e.deltaY);
        };

        el.addEventListener('wheel', handler, { passive: false });

        return () => el.removeEventListener('wheel', handler);
    }, [surfaceRef, selectMode, selectedId, onWheel]);
}
