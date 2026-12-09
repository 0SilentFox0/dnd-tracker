import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';

/** Mirrors `BattleCard`: map thumb, name + description, sides strip, three action buttons */
function BattleCardSkeleton() {
    return (
        <article
            data-slot="skeleton-battle-card"
            className="ds-panel flex min-w-0 flex-col overflow-hidden"
        >
            <Bone className="aspect-video w-full rounded-none" />
            <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
                <div className="space-y-1.5">
                    <Bone className="h-6 w-3/5" />
                    <Bone className="h-4 w-full" />
                </div>
                <Bone className="h-6 w-full" />
                <div className="flex items-center gap-2">
                    <Bone className="h-8 flex-1" />
                    <Bone className="h-8 flex-1" />
                    <Bone className="size-9" />
                </div>
            </div>
        </article>
    );
}

/** Mirrors `BattleList`: header, search + filter chips, prepared card grid, completed disclosure */
export function BattleListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="list">
            <PageHeaderSkeleton actions={2} />
            <div className="min-w-0 space-y-4">
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Bone className="h-10 min-w-0 sm:w-72" />
                    <div className="flex gap-1.5 px-1 py-1">
                        {Array.from({ length: 3 }, (_, i) => (
                            <Bone key={i} className="h-8 w-24 rounded-full" />
                        ))}
                    </div>
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-3">
                    {Array.from({ length: 6 }, (_, i) => (
                        <BattleCardSkeleton key={i} />
                    ))}
                </div>
                <div className="flex items-center gap-2 py-2">
                    <Bone className="h-6 w-32" />
                    <Bone className="h-5 w-8 rounded-full" />
                </div>
            </div>
        </SkeletonPage>
    );
}
