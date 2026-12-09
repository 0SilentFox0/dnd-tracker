import { useTranslations } from 'next-intl';

import {
    Bone,
    PageHeaderSkeleton,
    SkeletonPage,
} from '@/components/common/skeleton';
import { HudPanel } from '@/components/hud/page';

/** Mirrors `DmAiPageClient`: header, stacked settings panels, collapsed developers disclosure */
export function AiSettingsSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('generic')} width="page">
            <PageHeaderSkeleton actions={0} />
            <div className="space-y-4">
                {Array.from({ length: 3 }, (_, i) => (
                    <div key={i} data-slot="skeleton-ai-panel">
                        <HudPanel>
                            <Bone className="mb-3 h-6 w-48" />
                            <div className="space-y-2">
                                <Bone className="h-4 w-full" />
                                <Bone className="h-4 w-3/4" />
                                <Bone className="h-10 w-full" />
                            </div>
                        </HudPanel>
                    </div>
                ))}
                <Bone className="h-6 w-40" />
            </div>
        </SkeletonPage>
    );
}
