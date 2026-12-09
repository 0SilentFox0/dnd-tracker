import { useTranslations } from 'next-intl';

import { Bone } from './Bone';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';
import { SkeletonPage } from './SkeletonPage';

import { HudPanel } from '@/components/hud/page';

/** Header plus stacked panels, for DM routes that only redirect or have no list of their own */
export function GenericPageSkeleton({ panels = 3 }: { panels?: number }) {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('generic')} width="page">
            <PageHeaderSkeleton actions={0} />
            {Array.from({ length: panels }, (_, i) => (
                <div key={i} data-slot="skeleton-generic-panel">
                    <HudPanel className="space-y-3">
                        <Bone className="h-5 w-40" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-4/5" />
                    </HudPanel>
                </div>
            ))}
        </SkeletonPage>
    );
}
