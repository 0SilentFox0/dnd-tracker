import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';
import { HudCard } from '@/components/hud/page';

/** Mirrors `TrackGroups`: header, search + collapse button, group titles over `TrackList` tiles */
export function MusicListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="list">
            <PageHeaderSkeleton actions={3} />
            <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                    <Bone className="h-10 min-w-0 flex-1" />
                    <Bone className="h-9 w-10 shrink-0" />
                </div>
                <Bone className="h-5 w-40" />
                <ol className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
                    {Array.from({ length: 8 }, (_, i) => (
                        <li key={i} className="min-w-0">
                            <HudCard className="flex h-full flex-col gap-1 p-2">
                                <div
                                    data-slot="skeleton-track"
                                    className="space-y-1"
                                >
                                    <Bone className="h-14 w-full" />
                                    <Bone className="mx-auto h-4 w-4/5" />
                                    <Bone className="mx-auto h-3 w-3/5" />
                                    <Bone className="h-1 w-full" />
                                    <div className="flex justify-center gap-1 pt-1">
                                        <Bone className="size-8" />
                                        <Bone className="size-8" />
                                        <Bone className="size-8" />
                                        <Bone className="size-8" />
                                    </div>
                                </div>
                            </HudCard>
                        </li>
                    ))}
                </ol>
            </div>
        </SkeletonPage>
    );
}
