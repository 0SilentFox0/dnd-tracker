import { useTranslations } from 'next-intl';

import { Bone } from '@/components/common/skeleton';
import { HudFormPage } from '@/components/hud/form';

const SLIDES = 6;

/** Mirrors `DeckEditorPageClient`: narrow form page, name + scene fields, add bar, slide grid, buttons */
export function DeckEditorSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <div role="status" aria-busy="true" aria-label={t('detail')}>
            <HudFormPage
                header={{
                    title: <Bone className="h-8 w-56" />,
                    aside: <Bone className="h-4 w-20" />,
                }}
            >
                <div className="flex flex-col gap-4 px-4 py-3">
                    <Bone className="h-10 w-full" />
                    <Bone className="h-10 w-full" />
                    <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 3 }, (_, i) => (
                            <Bone key={i} className="h-9 w-32" />
                        ))}
                    </div>
                    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {Array.from({ length: SLIDES }, (_, i) => (
                            <li key={i} data-slot="skeleton-slide">
                                <Bone className="aspect-video w-full rounded-sm" />
                            </li>
                        ))}
                    </ol>
                    <div className="flex justify-end gap-2">
                        <Bone className="h-9 w-24" />
                        <Bone className="h-9 w-28" />
                    </div>
                </div>
            </HudFormPage>
        </div>
    );
}
