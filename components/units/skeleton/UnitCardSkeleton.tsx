import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { Bone } from '@/components/common/skeleton';

/** Mirrors `UnitCard`: portrait column, type line + name + action rows, stats panel */
export function UnitCardSkeleton() {
    return (
        <div data-slot="skeleton-unit-card" className={ORNATE_CARD_CLASS}>
            <div className="grid grid-cols-[10.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 p-5 pb-7 @3xl:grid-cols-[15rem_minmax(0,1fr)] @5xl:grid-cols-[15rem_minmax(0,1fr)_auto]">
                <Bone className="aspect-[3/4] w-full rounded-t-full rounded-b-lg" />
                <div className="min-w-0 space-y-3">
                    <div className="space-y-2">
                        <Bone className="h-4 w-2/5" />
                        <Bone className="h-7 w-3/5" />
                    </div>
                    <Bone className="h-4 w-full" />
                    <Bone className="h-4 w-5/6" />
                    <div className="grid grid-cols-2 gap-2">
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-full" />
                    </div>
                    <Bone className="h-4 w-4/5" />
                    <Bone className="h-4 w-2/3" />
                </div>
                <div className="col-span-2 @5xl:col-span-1">
                    <div className="space-y-3 rounded-xl border border-hud-accent/25 p-4 @5xl:w-104">
                        <div className="flex items-end gap-3">
                            <Bone className="h-12 w-16" />
                            <Bone className="h-12 flex-1" />
                        </div>
                        <div className="grid grid-cols-6 gap-1.5">
                            {Array.from({ length: 6 }, (_, i) => (
                                <Bone key={i} className="h-12" />
                            ))}
                        </div>
                        <Bone className="h-10 w-full" />
                    </div>
                </div>
            </div>
        </div>
    );
}
