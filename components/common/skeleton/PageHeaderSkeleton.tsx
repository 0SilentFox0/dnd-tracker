import type { ReactNode } from 'react';

import { Bone } from './Bone';

import { cn } from '@/lib/utils';

/** Same frame as `HudPageHeader`: title + subtitle on the left, action buttons on the right */
export function PageHeaderSkeleton({
    actions = 2,
    children,
    className,
}: {
    actions?: number;
    children?: ReactNode;
    className?: string;
}) {
    return (
        <header
            data-slot="skeleton-page-header"
            className={cn(
                'space-y-3 rounded-xl border border-hud-rule bg-hud-panel p-3 sm:p-4',
                className
            )}
        >
            <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between md:gap-4">
                <div className="min-w-0 space-y-2 md:min-w-[14rem] md:flex-1">
                    <Bone className="h-7 w-48" />
                    <Bone className="h-4 w-32" />
                </div>
                {actions > 0 && (
                    <div className="flex flex-wrap gap-2 md:justify-end">
                        {Array.from({ length: actions }, (_, i) => (
                            <Bone key={i} className="h-9 w-28" />
                        ))}
                    </div>
                )}
            </div>
            {children}
        </header>
    );
}
