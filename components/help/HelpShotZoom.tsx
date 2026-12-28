'use client';

import { type ReactNode, useEffect } from 'react';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { searchEscape } from '@/lib/hooks/help';

export function HelpShotZoom({
    children,
    inWindow,
    ...dialog
}: {
    /** opened from the search window, which is above every other dialog */
    inWindow: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    children: ReactNode;
}) {
    const { open, onOpenChange } = dialog;

    useEffect(() => {
        if (inWindow && open)
            return searchEscape.hold(() => onOpenChange(false));
    }, [inWindow, open, onOpenChange]);

    return (
        <ResponsiveDialog
            {...dialog}
            raised={inWindow}
            className="max-w-[min(96vw,90rem)]"
        >
            <div className="overflow-y-auto">{children}</div>
        </ResponsiveDialog>
    );
}
