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
        <div className={cn('flex flex-wrap gap-x-6 gap-y-3', className)}>
            {present.map(({ icon: Icon, value, label, tone }) => (
                <div
                    key={label}
                    className="flex min-w-0 flex-none flex-col items-center gap-1"
                >
                    <Icon
                        aria-hidden
                        className={cn(
                            'size-5 text-hud-muted',
                            tone === 'accent' && 'text-hud-accent-fg'
                        )}
                    />
                    <b
                        className={cn(
                            'hud-num text-center text-base leading-none break-words text-hud-ink',
                            tone === 'accent' && 'text-hud-accent-fg'
                        )}
                    >
                        {value}
                    </b>
                    <span className="truncate text-xs text-hud-muted">
                        {label}
                    </span>
                </div>
            ))}
        </div>
    );
}
