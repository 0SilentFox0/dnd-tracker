'use client';

import { type ReactNode, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { useDockHeightVar } from '@/lib/hooks/call';

const subscribeNoop = () => () => {};

export function CallDockFrame({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);

    const mounted = useSyncExternalStore(
        subscribeNoop,
        () => true,
        () => false
    );

    useDockHeightVar(ref, mounted);

    if (!mounted) return null;

    return createPortal(
        <div
            ref={ref}
            className="fixed right-4 bottom-[max(calc(1rem+var(--float-bottom,0px)),env(safe-area-inset-bottom))] z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2"
        >
            {children}
        </div>,
        document.body
    );
}
