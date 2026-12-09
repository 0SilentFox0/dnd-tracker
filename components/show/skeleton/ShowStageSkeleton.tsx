import { useTranslations } from 'next-intl';

import { Bone } from '@/components/common/skeleton';

/** Mirrors `ShowPageClient`: full-height stage with corner controls (no page chrome) */
export function ShowStageSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('generic')}
            className="flex min-h-[calc(100dvh-var(--app-header-h))] flex-col"
        >
            <div className="relative min-h-[60dvh] flex-1">
                <div data-slot="skeleton-show-stage" className="absolute inset-0">
                    <Bone className="size-full rounded-none" />
                </div>
                <div className="absolute top-3 left-3 z-20 flex gap-2">
                    <Bone className="h-8 w-28" />
                    <Bone className="h-8 w-20" />
                </div>
                <div className="absolute top-3 right-3 z-20 flex gap-2">
                    <Bone className="size-8" />
                    <Bone className="size-8" />
                </div>
            </div>
        </div>
    );
}
