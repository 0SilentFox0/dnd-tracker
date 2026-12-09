import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';
import { HudPanel } from '@/components/hud/page';

/** Mirrors `AcquaintancesPageClient`: header, search, two-column grid of avatar + name + text cards */
export function AcquaintancesSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="page">
            <PageHeaderSkeleton actions={0} />
            <div className="space-y-3">
                <Bone className="h-10 w-full" />
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {Array.from({ length: 6 }, (_, i) => (
                        <HudPanel key={i} className="space-y-3">
                            <div
                                data-slot="skeleton-acquaintance-card"
                                className="flex items-center gap-3"
                            >
                                <Bone className="size-12 shrink-0" />
                                <Bone className="h-6 w-2/5" />
                            </div>
                            <Bone className="h-4 w-full" />
                            <Bone className="h-4 w-3/4" />
                        </HudPanel>
                    ))}
                </div>
            </div>
        </SkeletonPage>
    );
}
