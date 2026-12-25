import type { ReactNode } from 'react';

import { RoutePending } from './RoutePending';

import { HudPage } from '@/components/hud/page';
import { cn } from '@/lib/utils';

type PageWidth = Parameters<typeof HudPage>[0]['width'];

/** HudPage frame + status role; `label` is the only text a screen reader gets */
export function SkeletonPage({
    label,
    width = 'wide',
    className,
    children,
}: {
    label: string;
    width?: PageWidth;
    className?: string;
    children: ReactNode;
}) {
    return (
        <HudPage width={width} className={cn('print:hidden', className)}>
            <div role="status" aria-busy="true" aria-label={label} className="space-y-3">
                <RoutePending />
                {children}
            </div>
        </HudPage>
    );
}
