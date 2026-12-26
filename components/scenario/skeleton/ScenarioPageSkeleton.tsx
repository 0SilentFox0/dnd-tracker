import { useTranslations } from 'next-intl';

import '@/components/scenario/book/scenario-book.css';
import '@/components/scenario/desk/scenario-desk.css';
import '@/components/scenario/desk/scenario-desk-context.css';
import '@/components/scenario/desk/scenario-desk-print.css';
import { Bone, RoutePending } from '@/components/common/skeleton';
import { scenarioFontClassName } from '@/components/scenario/book/fonts';
import { cn } from '@/lib/utils';

const SCENES = 4;

const SECTIONS = 3;

const CONTEXT = 2;

/** Mirrors `ScenarioDesk`: scenes zone, one reader panel (banner, head, text) and the context zone */
export function ScenarioPageSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('detail')}
            className={cn(
                'scenario-book scenario-book--page',
                scenarioFontClassName
            )}
        >
            <RoutePending />
            <div className="sb-bar">
                <div className="sb-bar-in">
                    <Bone className="mr-auto h-6 w-56 max-w-full" />
                    <div className="sb-bar-btns">
                        <Bone className="h-8 w-20" />
                        <Bone className="size-8" />
                    </div>
                </div>
            </div>
            <div className="sd-desk">
                <div className="sd-grid">
                    <aside className="sd-zone sd-zone-scenes">
                        <div className="sd-panel space-y-2 p-3">
                            <Bone className="h-6 w-24" />
                            {Array.from({ length: SCENES }, (_, i) => (
                                <div
                                    key={i}
                                    data-slot="skeleton-scenario-toc"
                                    className="flex items-center gap-2.5"
                                >
                                    <Bone className="h-[50px] w-[66px] shrink-0" />
                                    <Bone className="h-4 min-w-0 flex-1" />
                                </div>
                            ))}
                        </div>
                    </aside>
                    <div className="sd-center sd-panel">
                        <Bone className="h-[280px] w-full rounded-none max-sm:h-[190px]" />
                        <div className="flex flex-col items-center gap-3 px-7 py-5">
                            <Bone className="h-9 w-40" />
                            <Bone className="h-10 w-3/4" />
                        </div>
                        <div className="px-6 pb-8 sm:px-11">
                            {Array.from({ length: SECTIONS }, (_, i) => (
                                <section
                                    key={i}
                                    data-slot="skeleton-scenario-section"
                                    className="space-y-3 pb-6"
                                >
                                    <Bone className="h-8 w-64 max-w-full" />
                                    <Bone className="h-5 w-full" />
                                    <Bone className="h-5 w-full" />
                                    <Bone className="h-5 w-2/3" />
                                </section>
                            ))}
                        </div>
                    </div>
                    <aside className="sd-zone sd-zone-context">
                        {Array.from({ length: CONTEXT }, (_, i) => (
                            <div
                                key={i}
                                data-slot="skeleton-scenario-context"
                                className="sd-panel space-y-3 p-3"
                            >
                                <Bone className="h-5 w-32" />
                                <Bone className="h-32 w-full" />
                            </div>
                        ))}
                    </aside>
                </div>
            </div>
        </div>
    );
}
