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
}: {
    items: Array<IconStatItem | null>;
}) {
    const present = items.filter((i): i is IconStatItem => i !== null);

    if (!present.length) return null;

    return (
        <div className="flex flex-wrap gap-y-3">
            {present.map(({ icon: Icon, value, label, tone }) => (
                <div
                    key={label}
                    className="flex min-w-0 flex-1 basis-1/3 flex-col items-center gap-1 sm:basis-0"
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
