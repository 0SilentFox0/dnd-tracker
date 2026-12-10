import { useTranslations } from 'next-intl';

import { RULES_PAGE_CLASS } from '../builder/frame';

import { Bone, SkeletonPage } from '@/components/common/skeleton';

export function RuleGroupSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage
            label={t('form')}
            width="wide"
            className={RULES_PAGE_CLASS}
        >
            <div className="space-y-5">
                <div className="space-y-3">
                    <Bone className="h-6 w-48" />
                    <div className="flex items-center gap-4">
                        <Bone className="size-14 rounded-lg" />
                        <div className="space-y-1">
                            <Bone className="h-10 w-56" />
                            <Bone className="h-7 w-72 max-w-full" />
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_20rem]">
                    <div className="space-y-1 max-lg:hidden">
                        {Array.from({ length: 4 }, (_, i) => (
                            <Bone key={i} className="h-10 w-full" />
                        ))}
                    </div>
                    <div
                        data-slot="skeleton-rules-panel"
                        className="space-y-3 rounded-xl border border-hud-accent/20 p-5"
                    >
                        <Bone className="h-7 w-48" />
                        <Bone className="h-4 w-3/4" />
                        {Array.from({ length: 4 }, (_, i) => (
                            <Bone key={i} className="h-12 w-full" />
                        ))}
                    </div>
                    <Bone className="h-40 w-full rounded-xl max-xl:hidden" />
                </div>
            </div>
        </SkeletonPage>
    );
}
