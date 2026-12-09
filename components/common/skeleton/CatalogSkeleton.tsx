import type { ReactNode } from 'react';

import { Bone } from './Bone';

/** Same grid and rail panel as `UnitCatalog` / `SpellCatalog`: 19rem rail + content column */
export function CatalogSkeleton({
    railRows = 7,
    children,
}: {
    railRows?: number;
    children: ReactNode;
}) {
    return (
        <div className="gap-6 space-y-4 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:space-y-0">
            <div
                data-slot="skeleton-rail"
                className="ds-panel rounded-xl p-2 lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:self-start"
            >
                <Bone className="h-10 w-full lg:hidden" />
                <div className="hidden flex-col lg:flex">
                    {Array.from({ length: railRows + 1 }, (_, i) => (
                        <div
                            key={i}
                            data-slot="skeleton-rail-row"
                            className="flex items-center gap-2 border-l-2 border-transparent py-2 pr-2 pl-3"
                        >
                            {i > 0 && <Bone className="size-7 shrink-0 rounded-full" />}
                            <Bone className="h-4 min-w-0 flex-1" />
                            <Bone className="h-4 w-6" />
                        </div>
                    ))}
                </div>
            </div>
            <div className="min-w-0 space-y-3">{children}</div>
        </div>
    );
}

/** Same frame as `GroupHeader` (icon + two lines + chevron) */
export function GroupHeaderSkeleton({ icon = 'size-9' }: { icon?: string }) {
    return (
        <div
            data-slot="skeleton-group-header"
            className="ds-panel flex items-center gap-3 rounded-xl px-3 py-2"
        >
            <Bone className={`${icon} shrink-0 rounded-full`} />
            <div className="min-w-0 flex-1 space-y-1.5">
                <Bone className="h-5 w-40" />
                <Bone className="h-3.5 w-20" />
            </div>
            <Bone className="size-4" />
        </div>
    );
}
