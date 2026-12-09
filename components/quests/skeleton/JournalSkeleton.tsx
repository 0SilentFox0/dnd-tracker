import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';
import { HudPanel } from '@/components/hud/page';

const GROUPS = [3, 2];

/** Mirrors `Journal`: header, status chips, panel with quest list aside + details column */
export function JournalSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="page" className="hud-wide">
            <PageHeaderSkeleton actions={1} />
            <div className="flex flex-wrap gap-2">
                {Array.from({ length: 5 }, (_, i) => (
                    <Bone key={i} className="h-9 w-24 rounded-full" />
                ))}
            </div>
            <HudPanel className="overflow-hidden !p-0">
                <div className="grid min-w-0 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
                    <aside className="space-y-5 border-b border-hud-line p-3 lg:border-r lg:border-b-0">
                        <Bone className="h-10 w-full" />
                        {GROUPS.map((count, g) => (
                            <section
                                key={g}
                                data-slot="skeleton-journal-group"
                                className="space-y-2"
                            >
                                <Bone className="mx-2 h-3.5 w-24" />
                                {Array.from({ length: count }, (_, i) => (
                                    <Bone key={i} className="h-16 w-full" />
                                ))}
                            </section>
                        ))}
                    </aside>
                    <div
                        data-slot="skeleton-journal-details"
                        className="space-y-4 p-6"
                    >
                        <Bone className="h-8 w-2/3" />
                        <Bone className="h-4 w-32" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-3/4" />
                    </div>
                </div>
            </HudPanel>
        </SkeletonPage>
    );
}
