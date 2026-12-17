import { useTranslations } from 'next-intl';

import { Bone, PageHeaderSkeleton, SkeletonPage } from '@/components/common/skeleton';
import { HudCard } from '@/components/hud/page';

const CARDS = 3;

/** Mirrors `DMShowPageClient`: page header with three actions over a grid of `DeckCard`s */
export function DeckListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="page">
            <PageHeaderSkeleton actions={3} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: CARDS }, (_, i) => (
                    <HudCard key={i} className="flex flex-col gap-2">
                        <div data-slot="skeleton-deck-card" className="contents">
                            <Bone className="aspect-video w-full rounded-sm" />
                            <div className="space-y-1.5">
                                <Bone className="h-5 w-2/3" />
                                <Bone className="h-4 w-20" />
                            </div>
                            <div className="flex gap-2">
                                <Bone className="h-8 w-14" />
                                <Bone className="h-8 w-24" />
                                <Bone className="h-8 w-16" />
                            </div>
                        </div>
                    </HudCard>
                ))}
            </div>
        </SkeletonPage>
    );
}
