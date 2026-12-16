import { useTranslations } from 'next-intl';

import {
    Bone,
    CatalogSkeleton,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';
import { HudCard } from '@/components/hud/page';

/** Mirrors the music page: header, banner, toolbar, category rail and sections of horizontal track cards */
export function MusicListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="wide">
            <PageHeaderSkeleton actions={2}>
                <div className="space-y-2">
                    <Bone className="h-28 w-full rounded-xl sm:h-36" />
                    <div className="flex gap-2">
                        <Bone className="h-10 min-w-0 flex-1" />
                        <Bone className="h-10 w-48" />
                        <Bone className="size-10" />
                    </div>
                </div>
            </PageHeaderSkeleton>
            <CatalogSkeleton>
                {[0, 1].map((s) => (
                    <section key={s} className="space-y-2">
                        <Bone className="h-6 w-48" />
                        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
                            {Array.from({ length: 4 }, (_, i) => (
                                <li key={i} className="min-w-0">
                                    <HudCard className="p-3">
                                        <div
                                            data-slot="skeleton-track"
                                            className="flex items-center gap-3"
                                        >
                                            <Bone className="size-11 shrink-0 rounded-full" />
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <Bone className="h-10 w-full" />
                                                <Bone className="h-3 w-24" />
                                            </div>
                                            <Bone className="size-10" />
                                        </div>
                                    </HudCard>
                                </li>
                            ))}
                        </ol>
                    </section>
                ))}
            </CatalogSkeleton>
        </SkeletonPage>
    );
}
