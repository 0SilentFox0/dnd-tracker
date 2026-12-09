import { useTranslations } from 'next-intl';

import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { Bone, SkeletonPage } from '@/components/common/skeleton';

function SectionSkeleton({ lines }: { lines: number }) {
    return (
        <section data-slot="skeleton-unit-section" className="space-y-3">
            <Bone className="h-5 w-32" />
            <div className="space-y-3">
                {Array.from({ length: lines }, (_, i) => (
                    <div key={i} className="space-y-1.5">
                        <Bone className="h-5 w-1/3" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-4/5" />
                    </div>
                ))}
            </div>
        </section>
    );
}

/** Mirrors `UnitPageClient`: arched portrait, top bar, hero stats, facts, trait/action panels, profile */
export function UnitPageSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('detail')} width="list">
            <article className={ORNATE_CARD_CLASS}>
                <div className="relative grid gap-6 p-5 sm:p-7 md:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
                    <Bone className="min-h-72 rounded-t-full rounded-b-lg md:min-h-96" />
                    <div className="min-w-0 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                            <Bone className="h-7 w-20" />
                            <Bone className="h-8 w-24" />
                        </div>
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 space-y-2">
                                <Bone className="h-10 w-64 max-w-full" />
                                <Bone className="h-6 w-48 max-w-full" />
                            </div>
                            <Bone className="size-16 shrink-0" />
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                            {Array.from({ length: 3 }, (_, i) => (
                                <div key={i} data-slot="skeleton-unit-stat"><Bone className="h-20" /></div>
                            ))}
                        </div>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                            {Array.from({ length: 6 }, (_, i) => (
                                <div key={i} data-slot="skeleton-unit-ability"><Bone className="h-[4.5rem]" /></div>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-hud-faint-deco/50 py-3 sm:grid-cols-3">
                            {Array.from({ length: 6 }, (_, i) => (
                                <div key={i} data-slot="skeleton-unit-fact" className="space-y-1.5">
                                    <Bone className="h-3 w-16" />
                                    <Bone className="h-4 w-full" />
                                </div>
                            ))}
                        </div>
                        <SectionSkeleton lines={2} />
                        <SectionSkeleton lines={3} />
                    </div>
                </div>
                <div className="relative border-t border-hud-rule p-5 sm:p-7">
                    <div data-slot="skeleton-unit-profile" className="space-y-3">
                        <Bone className="h-5 w-40" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-11/12" />
                        <Bone className="h-4 w-2/3" />
                    </div>
                </div>
            </article>
        </SkeletonPage>
    );
}
