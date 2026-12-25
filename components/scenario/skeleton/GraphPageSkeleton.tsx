import { useTranslations } from 'next-intl';

import { Bone, PageHeaderSkeleton, RoutePending } from '@/components/common/skeleton';
import { HudPage } from '@/components/hud/page';

/** Mirrors `GraphPageClient`: wide page, header, graph canvas at the real height */
export function GraphPageSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <HudPage className="max-w-[1800px] print:hidden">
            <div
                role="status"
                aria-busy="true"
                aria-label={t('detail')}
                className="space-y-3"
            >
                <RoutePending />
                <PageHeaderSkeleton actions={0} />
                <div
                    data-slot="skeleton-graph-canvas"
                    className="flex h-[calc(100dvh-13rem)] min-h-[480px] flex-col gap-3"
                >
                    <Bone className="h-9 w-full" />
                    <Bone className="min-h-0 flex-1" />
                </div>
            </div>
        </HudPage>
    );
}
