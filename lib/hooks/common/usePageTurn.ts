'use client';

import { useCallback, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

import { useReducedMotion } from '@/lib/hooks/common/device/useReducedMotion';
import {
    finishTurn,
    type TurnDirection,
    turnPage,
} from '@/lib/utils/common/browser/page-turn';

const TURN_MS = 700;

const STRIPS = 7;

export function usePageTurn(opts?: { ms?: number }) {
    const bookRef = useRef<HTMLDivElement | null>(null);

    // the ref is already detached when the unmount cleanup runs
    const turned = useRef<HTMLElement | null>(null);

    const still = useReducedMotion();

    const ms = opts?.ms ?? TURN_MS;

    useEffect(
        () => () => {
            if (turned.current) finishTurn(turned.current);
        },
        []
    );

    const turn = useCallback(
        (direction: TurnDirection, commit: () => void) => {
            const root = bookRef.current;

            if (!root || still) {
                if (root) finishTurn(root);

                commit();

                return;
            }

            turned.current = root;
            turnPage(root, {
                direction,
                ms,
                strips:
                    root.querySelectorAll(':scope > [data-book-page]').length >
                    1
                        ? STRIPS
                        : 1,
                commit: () => flushSync(commit),
            });
        },
        [ms, still]
    );

    return { bookRef, turn };
}
