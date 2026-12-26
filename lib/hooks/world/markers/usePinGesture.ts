'use client';

import { type HTMLAttributes, useCallback, useEffect, useRef } from 'react';

import { HERO_DRAG_THRESHOLD_PX } from '@/lib/constants/campaign/world';
import { usePointerDrag } from '@/lib/hooks/common';

interface PointerXY {
    clientX: number;
    clientY: number;
}

interface Options<Id extends string> {
    draggable: boolean;
    onClick?(id: Id): void;
    onDragMove?(id: Id, e: PointerXY): void;
    onDragEnd?(id: Id, e: PointerXY): void;
    onCancel?(): void;
}

export type PinBind = Pick<
    HTMLAttributes<HTMLElement>,
    'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'
>;

export function usePinGesture<Id extends string>(opts: Options<Id>) {
    const optsRef = useRef(opts);

    useEffect(() => {
        optsRef.current = opts;
    });

    const idRef = useRef<Id | null>(null);

    const stopKeys = useRef<(() => void) | null>(null);

    const clearKeys = useCallback(() => {
        stopKeys.current?.();
        stopKeys.current = null;
    }, []);

    const { handlers, cancel: dropGesture } = usePointerDrag<HTMLElement>({
        threshold: HERO_DRAG_THRESHOLD_PX,
        onStart: (e) => {
            e.stopPropagation();
            clearKeys();

            const onKey = (k: KeyboardEvent) => {
                if (k.key !== 'Escape') return;

                k.preventDefault();
                dropGesture();
                clearKeys();
                optsRef.current.onCancel?.();
            };

            window.addEventListener('keydown', onKey, true);
            stopKeys.current = () =>
                window.removeEventListener('keydown', onKey, true);
        },
        onMove: (drag, e) => {
            const id = idRef.current;

            if (id === null || !optsRef.current.draggable) return;

            e.stopPropagation();

            if (drag.active) optsRef.current.onDragMove?.(id, e);
        },
        onEnd: (drag, e, cancelled) => {
            const id = idRef.current;

            clearKeys();

            if (cancelled) {
                optsRef.current.onCancel?.();

                return;
            }

            if (id === null) return;

            e.stopPropagation();

            if (drag.active && optsRef.current.draggable)
                optsRef.current.onDragEnd?.(id, e);
            else optsRef.current.onClick?.(id);
        },
    });

    const bind = useCallback(
        (id: Id): PinBind => ({
            onPointerDown: (e) => {
                idRef.current = id;
                handlers.onPointerDown(e);
            },
            onPointerMove: handlers.onPointerMove,
            onPointerUp: handlers.onPointerUp,
            onPointerCancel: handlers.onPointerCancel,
        }),
        [handlers]
    );

    useEffect(() => clearKeys, [clearKeys]);

    return { bind };
}
