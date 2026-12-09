import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';

/** Mirrors `CompendiumWizardLayout`: header, step rail, step column, sticky summary */
export function CompendiumSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('generic')} width="page">
            <PageHeaderSkeleton actions={2} />
            <div className="@container">
                <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_300px] @6xl:grid-cols-[240px_minmax(0,1fr)_340px]">
                    <div
                        data-slot="skeleton-compendium-rail"
                        className="ds-panel flex gap-2 p-3 @3xl:col-span-2 @6xl:col-span-1 @6xl:flex-col"
                    >
                        {Array.from({ length: 4 }, (_, i) => (
                            <Bone key={i} className="h-8 w-full" />
                        ))}
                    </div>
                    <div
                        data-slot="skeleton-compendium-step"
                        className="ds-panel min-w-0 space-y-4 p-4"
                    >
                        <Bone className="h-7 w-56" />
                        <Bone className="h-4 w-3/4" />
                        <Bone className="h-40 w-full" />
                    </div>
                    <div
                        data-slot="skeleton-compendium-summary"
                        className="ds-panel space-y-3 p-4 @3xl:self-start"
                    >
                        <Bone className="h-5 w-32" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-2/3" />
                    </div>
                </div>
            </div>
        </SkeletonPage>
    );
}
