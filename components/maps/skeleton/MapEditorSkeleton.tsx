import { useTranslations } from 'next-intl';

import { Bone } from '@/components/common/skeleton';

/** Mirrors `MapEditorScreen`: viewport-height frame with a toolbar row and the canvas */
export function MapEditorSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('detail')}
            className="flex h-[calc(100dvh-var(--app-header-h,89px)-3.5rem)] min-h-0 flex-col gap-3 overflow-hidden p-3 print:hidden"
        >
            <div
                data-slot="skeleton-map-toolbar"
                className="flex shrink-0 items-center gap-2"
            >
                <Bone className="h-9 w-48" />
                <Bone className="h-9 w-24" />
                <Bone className="ml-auto h-9 w-28" />
            </div>
            <div data-slot="skeleton-map-canvas" className="flex min-h-0 flex-1 flex-col">
                <Bone className="min-h-0 flex-1" />
            </div>
        </div>
    );
}
