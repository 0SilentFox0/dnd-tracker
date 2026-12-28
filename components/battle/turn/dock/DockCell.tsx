import type { ComponentType, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** a budget name is the campaign's own, so it may be long */
const CLIPPED = 'max-w-full truncate';

export function DockCell({
    icon: Icon,
    label,
    spent,
    spentLabel,
    count,
}: {
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
    label: string;
    spent: boolean;
    spentLabel: string;
    /** instead of "1 / 1" */
    count?: ReactNode;
}) {
    return (
        <span
            data-state={spent ? 'spent' : 'ready'}
            title={count ? label : undefined}
            className="hud-dock-cell"
        >
            <Icon aria-hidden />
            <span className={cn('hud-dock-label hud-sc', count && CLIPPED)}>
                {label}
            </span>
            {count ?? (
                <span aria-hidden className="hud-dock-count">
                    {spent ? 0 : 1} / 1
                </span>
            )}
            {spent && <span className="sr-only">{spentLabel}</span>}
        </span>
    );
}
