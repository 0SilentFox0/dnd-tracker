import { useTranslations } from 'next-intl';

import { Bone, PageHeaderSkeleton, SkeletonPage } from '@/components/common/skeleton';
import { HudCard } from '@/components/hud/page';

const CARDS = 6;

/** Mirrors `DMCharactersClient`: header with type/view chips, search, grid of character cards */
export function CharactersListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="list">
            <PageHeaderSkeleton actions={3}>
                <div className="flex flex-wrap gap-2">
                    {Array.from({ length: 3 }, (_, i) => (
                        <Bone key={i} className="h-8 w-24 rounded-full" />
                    ))}
                </div>
                <div className="flex flex-wrap gap-2">
                    {Array.from({ length: 2 }, (_, i) => (
                        <Bone key={i} className="h-8 w-20 rounded-full" />
                    ))}
                </div>
            </PageHeaderSkeleton>
            <Bone className="h-10 w-full" />
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: CARDS }, (_, i) => (
                    <div key={i} data-slot="skeleton-character-card">
                        <HudCard className="space-y-3 p-3">
                            <Bone className="h-72 max-h-72 w-full" />
                            <div className="flex items-start gap-3">
                                <div className="min-w-0 flex-1 space-y-1">
                                    <Bone className="h-6 w-40" />
                                    <Bone className="h-4 w-32" />
                                    <Bone className="h-5 w-24 rounded-full" />
                                </div>
                                <Bone className="size-8 shrink-0 rounded-full" />
                            </div>
                            <div className="flex gap-1.5">
                                {Array.from({ length: 3 }, (_, k) => (
                                    <Bone key={k} className="h-10 w-14" />
                                ))}
                            </div>
                        </HudCard>
                    </div>
                ))}
            </div>
        </SkeletonPage>
    );
}
