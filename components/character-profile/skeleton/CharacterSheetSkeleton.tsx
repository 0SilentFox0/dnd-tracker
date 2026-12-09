import { useTranslations } from 'next-intl';

import { Bone } from '@/components/common/skeleton';
import { HUD_SURFACE } from '@/components/hud/surface';
import { cn } from '@/lib/utils';

const ABILITIES = 6;

const TABS = 6;

/** Mirrors `CharacterProfile` / `SheetLayout`: top bar, portrait + identity + vitals, ability row, tabs, panels */
export function CharacterSheetSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('character')}
            className={cn(HUD_SURFACE, 'pb-[calc(env(safe-area-inset-bottom,0px)+3rem)] print:hidden')}
        >
            <div className="sheet-root relative mx-auto my-4 flex w-full flex-col rounded-xl border border-hud-line bg-hud-page/60 p-2.5">
                <div
                    data-slot="skeleton-sheet-topbar"
                    className="flex min-h-12 items-center justify-between gap-3 border-b border-hud-rule px-4"
                >
                    <Bone className="h-5 w-56" />
                    <Bone className="h-10 w-24" />
                </div>
                <div className="grid grid-cols-[104px_minmax(0,1fr)] px-4 pt-4 pb-4 max-lg:gap-x-4 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-x-8">
                    <div data-slot="skeleton-sheet-portrait">
                        <Bone className="aspect-[3/4] w-full" />
                    </div>
                    <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:justify-between lg:gap-4">
                        <div className="col-start-2 grid min-w-0 content-start gap-3 self-center lg:self-start lg:pt-1">
                            <Bone className="h-7 w-48 lg:h-14 lg:w-96" />
                            <div className="flex flex-wrap gap-2">
                                <Bone className="h-8 w-28" />
                                <Bone className="h-8 w-28" />
                                <Bone className="h-8 w-24" />
                            </div>
                        </div>
                        <div data-slot="skeleton-sheet-vitals" className="col-span-full lg:col-span-1">
                            <Bone className="mt-4 h-28 w-full lg:mt-0" />
                        </div>
                    </div>
                    <div className="col-span-full -mx-4 mt-6">
                        <div
                            data-slot="skeleton-sheet-abilities"
                            className="grid grid-cols-3 gap-3 px-4 pb-4 lg:grid-cols-6"
                        >
                            {Array.from({ length: ABILITIES }, (_, i) => (
                                <Bone key={i} className="h-24 w-full" />
                            ))}
                        </div>
                        <div
                            data-slot="skeleton-sheet-tabs"
                            className="flex gap-2 overflow-hidden border-b border-hud-rule px-4 pb-2"
                        >
                            {Array.from({ length: TABS }, (_, i) => (
                                <Bone key={i} className="h-9 w-24 shrink-0" />
                            ))}
                        </div>
                        <div className="grid gap-4 px-4 pt-4 lg:grid-cols-2">
                            {[0, 1].map((i) => (
                                <div
                                    key={i}
                                    data-slot="skeleton-sheet-panel"
                                    className="space-y-3"
                                >
                                    <Bone className="h-6 w-40" />
                                    <Bone className="h-12 w-full" />
                                    <Bone className="h-12 w-full" />
                                    <Bone className="h-12 w-full" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
