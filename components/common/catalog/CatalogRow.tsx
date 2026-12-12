import type { ReactNode } from 'react';

import { HudCard } from '@/components/hud/page';
import { cn } from '@/lib/utils';

export interface CatalogRowProps {
    icon: ReactNode;
    title: string;
    eyebrow?: string;
    description?: string;
    slots?: { details?: ReactNode; aside?: ReactNode; action?: ReactNode };
    accent?: string;
    className?: string;
}

export function CatalogRow({
    icon,
    title,
    eyebrow,
    description,
    slots,
    accent,
    className,
}: CatalogRowProps) {
    const { details, aside, action } = slots ?? {};

    return (
        <HudCard accent={accent} className={className}>
            <div
                className={cn(
                    'grid items-start gap-3',
                    'grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto]'
                )}
            >
                <div className="shrink-0">{icon}</div>
                <div className="min-w-0 space-y-1">
                    {eyebrow && <p className="hud-label">{eyebrow}</p>}
                    <h3 className="hud-sc truncate text-base text-hud-ink">
                        {title}
                    </h3>
                    {description && (
                        <p className="line-clamp-2 text-sm text-hud-muted">
                            {description}
                        </p>
                    )}
                    {details}
                </div>
                {(aside || action) && (
                    <div className="col-span-2 flex items-center justify-end gap-2 sm:col-span-1 sm:flex-col sm:items-end">
                        {aside}
                        {action}
                    </div>
                )}
            </div>
        </HudCard>
    );
}
