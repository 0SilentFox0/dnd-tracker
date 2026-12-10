import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';

export function RulesDashboardSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('form')} width="page">
            <PageHeaderSkeleton actions={1} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                    <Bone
                        key={i}
                        slot="skeleton-rules-group"
                        className="aspect-[16/9] w-full rounded-xl"
                    />
                ))}
            </div>
        </SkeletonPage>
    );
}
