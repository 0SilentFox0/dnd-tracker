import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import type { TrackViewMode } from '@/lib/utils/audio/track-view';

export function TrackCollection({
    view,
    children,
}: {
    view: TrackViewMode;
    children: ReactNode;
}) {
    return (
        <ol
            className={cn(
                view === 'grid'
                    ? 'grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3'
                    : 'flex flex-col gap-1'
            )}
        >
            {children}
        </ol>
    );
}
