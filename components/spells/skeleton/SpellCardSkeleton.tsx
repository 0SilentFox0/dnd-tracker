import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { Bone } from '@/components/common/skeleton';

/** Mirrors `SpellCard`: portrait + level badge, name/stats row, lead text, meta, class chips */
export function SpellCardSkeleton() {
    return (
        <div data-slot="skeleton-spell-card" className={ORNATE_CARD_CLASS}>
            <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-4 p-5 pb-9 @3xl:grid-cols-[15rem_minmax(0,1fr)]">
                <Bone className="aspect-[3/4] w-full rounded-t-full rounded-b-lg" />
                <div className="min-w-0 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 pr-12">
                        <div className="min-w-0 space-y-2">
                            <Bone className="h-4 w-28" />
                            <Bone className="h-7 w-44" />
                        </div>
                        <Bone className="h-14 w-40" />
                    </div>
                    <div className="space-y-2">
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-11/12" />
                        <Bone className="h-4 w-3/5" />
                    </div>
                    <Bone className="h-4 w-4/5" />
                    <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 3 }, (_, i) => (
                            <Bone key={i} className="h-6 w-20 rounded-full" />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
