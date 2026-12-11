'use client';

import type { LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function QuickStartTile({
    icon: Icon,
    label,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    onClick: () => void;
}) {
    return (
        <Button
            type="button"
            variant="outline"
            data-ux-tile
            className="h-auto justify-start gap-3 py-2 text-left whitespace-normal"
            onClick={onClick}
        >
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span className="min-w-0">{label}</span>
        </Button>
    );
}
