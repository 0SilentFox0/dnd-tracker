import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';

/** Mirrors `RulesBook`: header with filter and chips, section rail, form column, "changed" aside */
export function RulesSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('form')} width="page">
            <PageHeaderSkeleton actions={1}>
                <div className="flex flex-wrap gap-2">
                    {Array.from({ length: 4 }, (_, i) => (
                        <Bone key={i} className="h-6 w-24 rounded-full" />
                    ))}
                </div>
            </PageHeaderSkeleton>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_var(--split-aside)] xl:grid-cols-[var(--rail-w)_minmax(0,1fr)_var(--split-aside)]">
                <div className="hud-scroll-x flex gap-1 overflow-x-auto p-1.5 lg:col-span-2 xl:col-span-1 xl:flex-col xl:gap-0.5 xl:p-0">
                    {Array.from({ length: 8 }, (_, i) => (
                        <div
                            key={i}
                            data-slot="skeleton-rules-tab"
                            className="shrink-0"
                        >
                            <Bone className="h-10 w-28 xl:w-full" />
                        </div>
                    ))}
                </div>
                <div className="min-w-0 space-y-4">
                    {Array.from({ length: 2 }, (_, i) => (
                        <section
                            key={i}
                            data-slot="skeleton-rules-section"
                            className="space-y-3"
                        >
                            <Bone className="h-6 w-48" />
                            <div className="ds-fields">
                                {Array.from({ length: 6 }, (_, f) => (
                                    <div key={f} className="space-y-1.5">
                                        <Bone className="h-4 w-24" />
                                        <Bone className="h-10 w-full" />
                                    </div>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
                <aside
                    data-slot="skeleton-rules-aside"
                    className="ds-panel space-y-3 p-4 lg:self-start"
                >
                    <Bone className="h-5 w-32" />
                    <Bone className="h-4 w-full" />
                    <div className="flex gap-2">
                        <Bone className="h-9 w-24" />
                        <Bone className="h-9 w-24" />
                    </div>
                </aside>
            </div>
        </SkeletonPage>
    );
}
