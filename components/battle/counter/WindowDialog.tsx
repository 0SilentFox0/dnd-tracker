'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';

interface WindowDialogProps {
    title: string;
    description: string;
    secondsLeft: number;
    /** DM only */
    closeAll?: { label: string; isPending: boolean; onClick: () => void };
    children: ReactNode;
}

export function WindowDialog({
    title,
    description,
    secondsLeft,
    closeAll,
    children,
}: WindowDialogProps) {
    return (
        <ResponsiveDialog
            open
            onOpenChange={() => undefined}
            dismissible={false}
            hud
            title={title}
            description={description}
            footer={
                closeAll && (
                    <Button
                        variant="outline"
                        disabled={closeAll.isPending}
                        onClick={closeAll.onClick}
                    >
                        {closeAll.label}
                    </Button>
                )
            }
        >
            <div className="space-y-3 py-2">
                <div className="text-center text-2xl font-bold tabular-nums">
                    {secondsLeft}
                </div>
                <ul className="space-y-2">{children}</ul>
            </div>
        </ResponsiveDialog>
    );
}

interface OfferCardProps {
    name: string;
    passLabel: string;
    isPending: boolean;
    onPass: () => void;
    actions?: ReactNode;
    children?: ReactNode;
}

export function OfferCard({
    name,
    passLabel,
    isPending,
    onPass,
    actions,
    children,
}: OfferCardProps) {
    return (
        <li className="space-y-2 rounded-sm border border-white/15 p-2">
            <div className="font-semibold">{name}</div>
            {children}
            <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" disabled={isPending} onClick={onPass}>
                    {passLabel}
                </Button>
                {actions}
            </div>
        </li>
    );
}
