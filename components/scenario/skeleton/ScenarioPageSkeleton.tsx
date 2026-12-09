import { useTranslations } from 'next-intl';

import '@/components/scenario/book/scenario-book.css';
import { Bone } from '@/components/common/skeleton';
import { scenarioFontClassName } from '@/components/scenario/book/fonts';
import { cn } from '@/lib/utils';

const TOC = 6;

const SECTIONS = 3;

/** Mirrors `ScenarioPageClient`: sticky bar, section TOC, sections as text column + notes column */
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
            <div className="sb-bar">
                <div className="sb-bar-in">
                    <Bone className="mr-auto h-6 w-56 max-w-full" />
                    <div className="sb-bar-btns">
                        <Bone className="h-8 w-20" />
                        <Bone className="h-8 w-20" />
                        <Bone className="size-8" />
                    </div>
                </div>
            </div>
            <div className="sb-layout">
                <aside className="sb-toc hidden lg:block">
                    <div className="sb-toc-list">
                        {Array.from({ length: TOC }, (_, i) => (
                            <div
                                key={i}
                                data-slot="skeleton-scenario-toc"
                                className="flex items-center gap-2 px-2 py-1.5"
                            >
                                <Bone className="size-4 shrink-0" />
                                <Bone className="h-4 min-w-0 flex-1" />
                            </div>
                        ))}
                    </div>
                </aside>
                <div className="sb-content">
                    <header className="title">
                        <Bone className="h-12 w-3/4" />
                        <Bone className="mt-3 h-5 w-1/2" />
                    </header>
                    <main>
                        {Array.from({ length: SECTIONS }, (_, i) => (
                            <section
                                key={i}
                                data-slot="skeleton-scenario-section"
                            >
                                <Bone className="mt-8 mb-2 h-8 w-64 max-w-full" />
                                <div className="row">
                                    <div className="space-y-3">
                                        <Bone className="h-5 w-full" />
                                        <Bone className="h-5 w-full" />
                                        <Bone className="h-5 w-11/12" />
                                        <Bone className="h-5 w-2/3" />
                                    </div>
                                    <Bone className="hidden h-32 w-full md:block" />
                                </div>
                            </section>
                        ))}
                    </main>
                </div>
            </div>
        </div>
    );
}
