import { useTranslations } from 'next-intl';

import { Bone, SkeletonPage } from '@/components/common/skeleton';

export function RuleGroupSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('form')} width="page">
            <Bone className="h-4 w-40" />
            <Bone
                slot="skeleton-rules-banner"
                className="h-32 w-full rounded-xl"
            />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
                <div className="space-y-1">
                    {Array.from({ length: 4 }, (_, i) => (
                        <Bone key={i} className="h-10 w-full" />
                    ))}
                </div>
                <div className="space-y-3">
                    <Bone className="h-6 w-48" />
                    {Array.from({ length: 4 }, (_, i) => (
                        <Bone key={i} className="h-12 w-full" />
                    ))}
                </div>
            </div>
        </SkeletonPage>
    );
}
