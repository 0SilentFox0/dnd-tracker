import type { ReactNode } from 'react';

import { HudPage } from '@/components/hud/page';

type PageWidth = Parameters<typeof HudPage>[0]['width'];

/** HudPage frame + status role; `label` is the only text a screen reader gets */
export function SkeletonPage({
    label,
    width = 'wide',
    children,
}: {
    label: string;
    width?: PageWidth;
    children: ReactNode;
}) {
    return (
        <HudPage width={width} className="print:hidden">
            <div role="status" aria-busy="true" aria-label={label} className="space-y-3">
                {children}
            </div>
        </HudPage>
    );
}
