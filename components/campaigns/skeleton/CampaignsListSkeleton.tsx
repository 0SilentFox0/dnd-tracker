import { useTranslations } from 'next-intl';

import { Bone, SkeletonPage } from '@/components/common/skeleton';
import { HudCard } from '@/components/hud/page';

const CARDS = 5;

/** Mirrors the campaigns page: icon + title header with actions, grid of cover cards, "new" tile */
export function CampaignsListSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="wide">
            <header
                data-slot="skeleton-campaigns-header"
                className="mb-5 flex flex-col gap-4 border-b border-hud-line pt-1 pb-4 sm:mb-6 sm:pb-5 lg:flex-row lg:items-end lg:justify-between"
            >
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <Bone className="size-10 shrink-0 sm:size-12" />
                    <Bone className="h-9 w-56 sm:h-10" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Bone className="h-11 w-32" />
                    <Bone className="h-11 w-40" />
                </div>
            </header>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: CARDS }, (_, i) => (
                    <HudCard
                        key={i}
                        className="relative overflow-hidden !p-0"
                    >
                        <div data-slot="skeleton-campaign-card" className="flex h-full flex-col">
                            <Bone className="h-[120px] w-full rounded-none" />
                            <div className="flex flex-1 flex-col gap-3 p-4">
                                <div className="flex items-start justify-between gap-2">
                                    <Bone className="h-6 w-40" />
                                    <Bone className="h-6 w-14 rounded-full" />
                                </div>
                                <Bone className="h-4 w-full" />
                                <div className="space-y-1">
                                    <Bone className="h-4 w-24" />
                                    <Bone className="h-4 w-28" />
                                </div>
                                <Bone className="mt-auto h-11 w-full" />
                            </div>
                        </div>
                    </HudCard>
                ))}
                <div data-slot="skeleton-campaign-new" className="flex min-h-24">
                    <Bone className="w-full rounded-xl" />
                </div>
            </div>
        </SkeletonPage>
    );
}
