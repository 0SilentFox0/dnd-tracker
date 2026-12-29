'use client';

import {
    type MouseEvent,
    type PointerEvent,
    useRef,
} from 'react';

import { insideScroller } from '@/lib/hooks/common/input/useSwipeTabs';
import type { TurnDirection } from '@/lib/utils/common/browser/page-turn';

const MIN_DISTANCE = 60;

const CLICK_AFTER_SWIPE_MS = 400;

export function swipeDirection(dx: number, dy: number): TurnDirection | null {
    if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2)
        return null;

    return dx < 0 ? 'forward' : 'back';
}

/** Touch and pen only: a mouse drag selects text. The element needs `touch-action: pan-y`. */
export function useBookSwipe(turn: { back?: () => void; forward?: () => void }) {
    const start = useRef<{ x: number; y: number } | null>(null);

    const swipedAt = useRef<number | null>(null);

    return {
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
            swipedAt.current = null;
            start.current =
                e.isPrimary &&
                e.pointerType !== 'mouse' &&
                !insideScroller(e.target, e.currentTarget)
                    ? { x: e.clientX, y: e.clientY }
                    : null;
        },
        onPointerUp: (e: PointerEvent<HTMLElement>) => {
            const from = start.current;

            start.current = null;

            if (!from || !e.isPrimary) return;

            const direction = swipeDirection(
                e.clientX - from.x,
                e.clientY - from.y
            );

            if (!direction) return;

            swipedAt.current = e.timeStamp;
            turn[direction]?.();
        },
        onPointerCancel: () => {
            start.current = null;
        },
        // a pen may still click what the swipe started on; keyboard clicks have no detail
        onClickCapture: (e: MouseEvent<HTMLElement>) => {
            const at = swipedAt.current;

            swipedAt.current = null;

            if (
                at === null ||
                !e.detail ||
                e.timeStamp - at > CLICK_AFTER_SWIPE_MS
            )
                return;

            e.preventDefault();
            e.stopPropagation();
        },
    };
}
