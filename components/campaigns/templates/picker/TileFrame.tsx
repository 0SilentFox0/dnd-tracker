import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

export function TileFrame({
    selected,
    artClass,
    art,
    children,
}: {
    selected: boolean;
    artClass?: string;
    art?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'relative flex min-h-36 overflow-hidden rounded-xl border bg-hud-panel transition-colors focus-within:border-hud-accent',
                selected
                    ? 'border-hud-accent'
                    : 'border-hud-edge hover:border-hud-muted'
            )}
        >
            <div
                aria-hidden
                className={cn(
                    'relative w-28 shrink-0 sm:w-36',
                    artClass ?? 'bg-hud-edge/30'
                )}
            >
                {art}
            </div>
            {children}
        </div>
    );
}

export function SelectedMark() {
    return (
        <span className="mr-1 flex size-5 items-center justify-center rounded-lg bg-hud-accent text-hud-accent-ink">
            <Check className="size-3.5" aria-hidden />
        </span>
    );
}
