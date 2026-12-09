import { useTranslations } from 'next-intl';

import { SpellCardSkeleton } from './SpellCardSkeleton';

import {
    Bone,
    CatalogSkeleton,
    GroupHeaderSkeleton,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';

const LEVELS = [2, 2];

/** Mirrors `DMSpellsPageClient`: header, filter chips, group rail, groups with level blocks of spell cards */
export function SpellsListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')}>
            <PageHeaderSkeleton actions={3} />
            <div className="flex flex-wrap gap-2">
                {Array.from({ length: 5 }, (_, i) => (
                    <Bone key={i} className="h-8 w-24 rounded-full" />
                ))}
            </div>
            <CatalogSkeleton>
                <section data-slot="skeleton-spell-group">
                    <GroupHeaderSkeleton icon="size-6" />
                    <div className="space-y-4 pt-3">
                        {LEVELS.map((cards, l) => (
                            <div key={l} data-slot="skeleton-spell-level" className="space-y-3">
                                <div className="flex items-center gap-2 border-b border-hud-rule pb-1">
                                    <Bone className="h-4 w-24" />
                                </div>
                                <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
                                    {Array.from({ length: cards }, (_, i) => (
                                        <SpellCardSkeleton key={i} />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </CatalogSkeleton>
        </SkeletonPage>
    );
}
