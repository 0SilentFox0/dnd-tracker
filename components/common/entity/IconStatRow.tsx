import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface IconStatItem {
    icon: LucideIcon;
    value: ReactNode;
    label: string;
    tone?: 'accent';
}

export function IconStatRow({
    items,
    className,
}: {
    items: Array<IconStatItem | null>;
    className?: string;
}) {
    const present = items.filter((i): i is IconStatItem => i !== null);

    if (!present.length) return null;

    return (
        <div className={cn('flex flex-wrap gap-x-5 gap-y-3', className)}>
            {present.map(({ icon: Icon, value, label, tone }) => (
                <div
                    key={label}
                    className="flex min-w-0 flex-none flex-col items-center gap-1"
                >
                    <Icon
                        aria-hidden
                        className={cn(
                            'size-6 text-hud-muted',
                            tone === 'accent' && 'text-hud-accent-fg'
                        )}
                    />
                    <b
                        title={typeof value === 'string' || typeof value === 'number' ? String(value) : undefined}
                        className={cn(
                            'hud-num line-clamp-2 max-w-32 text-center text-lg leading-tight break-words text-balance text-hud-ink',
                            tone === 'accent' && 'text-hud-accent-fg'
                        )}
                    >
                        {value}
                    </b>
                    <span className="text-center text-xs text-hud-muted">
                        {label}
                    </span>
                </div>
            ))}
        </div>
    );
}
