import { useTranslations } from 'next-intl';

import { RULES_PAGE_CLASS } from '../builder/frame';

import { Bone, SkeletonPage } from '@/components/common/skeleton';

export function RulesDashboardSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage
            label={t('form')}
            width="wide"
            className={RULES_PAGE_CLASS}
        >
            <div className="space-y-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                        <Bone className="h-10 w-64" />
                        <Bone className="h-7 w-80 max-w-full" />
                    </div>
                    <Bone className="h-10 w-full sm:w-96" />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }, (_, i) => (
                        <div
                            key={i}
                            data-slot="skeleton-rules-group"
                            className="flex aspect-[9/4] min-h-32 gap-4 overflow-hidden rounded-xl border border-hud-accent/20"
                        >
                            <Bone className="h-full w-[40%] rounded-none" />
                            <div className="flex-1 space-y-2 py-4 pr-4">
                                <Bone className="h-5 w-2/3" />
                                <Bone className="h-4 w-full" />
                            </div>
                        </div>
                    ))}
                </div>
                <div data-slot="skeleton-rules-interface">
                    <Bone className="h-48 w-full rounded-xl sm:h-28" />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Bone className="h-16 w-full rounded-xl" />
                    <Bone className="h-16 w-full rounded-xl" />
                </div>
                <Bone className="h-16 w-full rounded-xl" />
            </div>
        </SkeletonPage>
    );
}
