import { useTranslations } from 'next-intl';

import '@/components/scenario/book/scenario-book.css';
import { Bone, RoutePending } from '@/components/common/skeleton';
import { scenarioFontClassName } from '@/components/scenario/book/fonts';
import { cn } from '@/lib/utils';

const ROWS = 6;

/** Mirrors `ScenarioIndexPageClient`: title, lead, search + button, stats, numbered rows */
export function ScenarioIndexSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('list')}
            className={cn(
                'scenario-book scenario-book--page',
                scenarioFontClassName
            )}
        >
            <RoutePending />
            <div className="sb-index">
                <Bone className="mb-2.5 h-14 w-2/3 max-w-lg" />
                <Bone className="mb-6 h-5 w-full max-w-md" />
                <div className="sb-tools">
                    <Bone className="h-9 min-w-0 flex-1 basis-56" />
                    <Bone className="h-9 w-32" />
                </div>
                <Bone className="mt-2.5 h-4 w-48" />
                <Bone className="mt-11 mb-3 h-7 w-32" />
                <ol>
                    {Array.from({ length: ROWS }, (_, i) => (
                        <li
                            key={i}
                            data-slot="skeleton-scenario-row"
                            className="sb-index-row"
                        >
                            <Bone className="h-8 w-8" />
                            <div className="space-y-2">
                                <Bone className="h-6 w-2/3" />
                                <Bone className="h-4 w-1/2" />
                            </div>
                            <Bone className="h-4 w-16" />
                            <Bone className="hidden h-6 w-14 sm:block" />
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    );
}
