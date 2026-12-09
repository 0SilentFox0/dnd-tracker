import { useTranslations } from 'next-intl';

import { UnitCardSkeleton } from './UnitCardSkeleton';

import {
    Bone,
    CatalogSkeleton,
    GroupHeaderSkeleton,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';

const GROUPS = [3, 2];

/** Mirrors `DMUnitsPageClient`: header with search + race chips, group rail, groups of unit cards */
export function UnitsListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')}>
            <PageHeaderSkeleton actions={3}>
                <div className="space-y-2">
                    <Bone className="h-10 w-full" />
                    <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 6 }, (_, i) => (
                            <Bone key={i} className="h-8 w-24 rounded-full" />
                        ))}
                    </div>
                </div>
            </PageHeaderSkeleton>
            <CatalogSkeleton>
                {GROUPS.map((cards, g) => (
                    <section key={g} data-slot="skeleton-unit-group">
                        <GroupHeaderSkeleton />
                        <div className="grid grid-cols-1 gap-4 pt-3 2xl:grid-cols-2">
                            {Array.from({ length: cards }, (_, i) => (
                                <UnitCardSkeleton key={i} />
                            ))}
                        </div>
                    </section>
                ))}
            </CatalogSkeleton>
        </SkeletonPage>
    );
}
