'use client';

import { type KeyboardEvent, useCallback, useEffect, useRef } from 'react';

export function useThumbMove(index: number, move: (dir: -1 | 1) => void) {
    const li = useRef<HTMLLIElement | null>(null);

    const bind = useCallback((el: HTMLLIElement | null) => {
        li.current = el;
    }, []);

    const moved = useRef(false);

    useEffect(() => {
        if (!moved.current) return;

        moved.current = false;

        li.current
            ?.querySelector<HTMLElement>('[aria-label][aria-current], button')
            ?.focus();
    }, [index]);

    const onKeyDownCapture = (e: KeyboardEvent<HTMLLIElement>) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;

        moved.current = true;

        e.preventDefault();
        e.stopPropagation();
        move(e.key === 'ArrowUp' ? -1 : 1);
        e.currentTarget.querySelector('button')?.focus();
    };

    return { bind, onKeyDownCapture };
}
