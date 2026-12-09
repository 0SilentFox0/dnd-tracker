import { useTranslations } from 'next-intl';

import '@/components/campaigns/dashboard/dashboard.css';
import { Bone, SkeletonPage } from '@/components/common/skeleton';
import { HudPanel } from '@/components/hud/page';

function PanelSkeleton({ rows = 3, span }: { rows?: number; span: string }) {
    return (
        <div data-slot="skeleton-dashboard-panel" className={`min-w-0 ${span}`}>
            <HudPanel as="div" className="h-full space-y-3">
                <Bone className="h-6 w-40" />
                {Array.from({ length: rows }, (_, i) => (
                    <Bone key={i} className="h-12 w-full" />
                ))}
            </HudPanel>
        </div>
    );
}

/** Mirrors the campaign overview: hero panel, then the 12-column grid of panels */
export function CampaignDashboardSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('detail')} width="page" className="campaign-dashboard hud-wide">
            <div className="[&>*+*]:mt-[18px]">
                <div data-slot="skeleton-dashboard-hero">
                <HudPanel as="div" className="dashboard-hero">
                    <div className="space-y-3">
                        <Bone className="h-4 w-40" />
                        <Bone className="h-10 w-72 max-w-full" />
                        <Bone className="h-4 w-full max-w-md" />
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        {Array.from({ length: 3 }, (_, i) => (
                            <Bone key={i} className="h-10 w-32" />
                        ))}
                    </div>
                </HudPanel>
                </div>
                <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
                    <PanelSkeleton span="lg:col-span-8" rows={4} />
                    <PanelSkeleton span="lg:col-span-4" rows={4} />
                    <PanelSkeleton span="lg:col-span-5" rows={2} />
                    <PanelSkeleton span="lg:col-span-4" rows={2} />
                    <PanelSkeleton span="lg:col-span-3" rows={2} />
                    <PanelSkeleton span="lg:col-span-12" rows={3} />
                </div>
            </div>
        </SkeletonPage>
    );
}
