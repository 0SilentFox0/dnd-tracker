'use client';

import { type ReactNode, useRef } from 'react';

import { useDockHeightVar } from '@/lib/hooks/call';

export function CallDockFrame({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);

    useDockHeightVar(ref);

    return (
        <div
            ref={ref}
            className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2"
        >
            {children}
        </div>
    );
}
