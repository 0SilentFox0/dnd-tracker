import { useTranslations } from 'next-intl';

import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { Bone, SkeletonPage } from '@/components/common/skeleton';
import { cn } from '@/lib/utils';

/** Mirrors `SpellPageClient`: hero card (portrait, header, stat columns, description, actions), flow panel, known-by */
export function SpellPageSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('detail')} width="list">
            <div className="space-y-4">
                <section className={cn(ORNATE_CARD_CLASS, 'p-6')}>
                    <div className="relative grid gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
                        <Bone className="aspect-[3/4] self-start" />
                        <div className="min-w-0 space-y-4">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0 space-y-2">
                                    <Bone className="h-9 w-64 max-w-full" />
                                    <Bone className="h-4 w-40" />
                                    <div className="flex gap-5">
                                        <Bone className="h-4 w-28" />
                                        <Bone className="h-4 w-20" />
                                    </div>
                                </div>
                                <Bone className="size-16 shrink-0" />
                            </div>
                            <div className="flex flex-wrap border-y border-hud-faint-deco/40 py-3">
                                {Array.from({ length: 4 }, (_, i) => (
                                    <div
                                        key={i}
                                        data-slot="skeleton-spell-stat"
                                        className="flex min-w-32 flex-1 flex-col items-center gap-1.5 px-3"
                                    >
                                        <Bone className="h-6 w-20" />
                                        <Bone className="h-3 w-14" />
                                    </div>
                                ))}
                            </div>
                            <div data-slot="skeleton-spell-description" className="space-y-2">
                                <Bone className="h-4 w-full" />
                                <Bone className="h-4 w-full" />
                                <Bone className="h-4 w-11/12" />
                                <Bone className="h-4 w-3/5" />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Bone className="h-6 w-16 rounded-full" />
                                <Bone className="h-6 w-20 rounded-full" />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 border-t border-hud-faint-deco/40 pt-3">
                                <Bone className="h-8 w-24" />
                                <Bone className="h-8 w-24" />
                                <Bone className="h-8 w-24" />
                            </div>
                        </div>
                    </div>
                </section>
                <section data-slot="skeleton-spell-flow" className="space-y-3 rounded-xl border border-hud-rule bg-hud-panel p-4">
                    <Bone className="h-5 w-32" />
                    <Bone className="h-16 w-full" />
                </section>
                <section data-slot="skeleton-spell-known-by" className="space-y-3 rounded-xl border border-hud-rule bg-hud-panel p-4">
                    <Bone className="h-5 w-40" />
                    <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 3 }, (_, i) => (
                            <Bone key={i} className="h-8 w-28" />
                        ))}
                    </div>
                </section>
            </div>
        </SkeletonPage>
    );
}
