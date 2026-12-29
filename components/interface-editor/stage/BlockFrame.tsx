'use client';

import type { LucideIcon } from 'lucide-react';

/** Stands in for a block the editor cannot draw with sample data */
export function BlockFrame({
    icon: Icon,
    name,
}: {
    icon: LucideIcon;
    name: string;
}) {
    return (
        <div className="flex size-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-dashed border-hud-rule bg-hud-panel text-hud-muted">
            <Icon className="size-7" aria-hidden />
            <span className="max-w-full truncate px-1 text-lg">{name}</span>
        </div>
    );
}
