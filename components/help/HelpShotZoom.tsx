'use client';

import type { ReactNode } from 'react';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';

export function HelpShotZoom({
    children,
    ...dialog
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <ResponsiveDialog {...dialog} className="max-w-[min(96vw,90rem)]">
            <div className="overflow-y-auto">{children}</div>
        </ResponsiveDialog>
    );
}
