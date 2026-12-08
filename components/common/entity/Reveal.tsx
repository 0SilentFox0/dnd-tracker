'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

const CLOSE_MS = 220;

// unmounts after the close transition so closed groups render no children
export function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
    const [shown, setShown] = useState(open);

    const [wasOpen, setWasOpen] = useState(open);

    const [closing, setClosing] = useState(false);

    if (wasOpen !== open) {
        setWasOpen(open);
        setClosing(!open);
    }

    useEffect(() => {
        if (!open) return;

        const frame = requestAnimationFrame(() => setShown(true));

        return () => {
            cancelAnimationFrame(frame);
            setShown(false);
        };
    }, [open]);

    useEffect(() => {
        if (!closing) return;

        const timer = setTimeout(() => setClosing(false), CLOSE_MS);

        return () => clearTimeout(timer);
    }, [closing]);

    if (!open && !closing) return null;

    return (
        <div
            className={cn(
                'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                shown ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
            )}
        >
            <div className="-m-1 min-h-0 overflow-hidden p-1">{children}</div>
        </div>
    );
}
