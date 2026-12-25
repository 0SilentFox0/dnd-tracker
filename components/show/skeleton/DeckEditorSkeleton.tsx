import { useTranslations } from 'next-intl';

import { Bone, RoutePending } from '@/components/common/skeleton';
import { HudPage } from '@/components/hud/page';

const THUMBS = 6;

const TABS = 6;

/** Mirrors `DeckEditorPageClient`: header strip, then filmstrip | framed canvas with tool column | inspector (lg); canvas over a horizontal filmstrip below lg */
export function DeckEditorSkeleton() {
    const t = useTranslations('common.loading');

    return (
        <HudPage
            width="wide"
            className="print:hidden lg:flex lg:h-[calc(100dvh-var(--shell-header-h)-var(--rail-bottom-active,0px))] lg:flex-col lg:gap-3 lg:space-y-0 lg:py-3"
        >
            <div
                role="status"
                aria-busy="true"
                aria-label={t('detail')}
                className="contents"
            >
                <RoutePending />
                <div
                    data-slot="skeleton-editor-header"
                    className="flex items-center gap-2 border-b border-hud-rule bg-hud-panel px-3 py-2 sm:gap-3 sm:px-4 sm:py-3 lg:shrink-0"
                >
                    <Bone className="h-8 w-8 shrink-0 sm:w-32" />
                    <Bone className="h-10 min-w-0 flex-1 sm:max-w-sm sm:min-w-48" />
                    <Bone className="h-8 w-32 max-sm:hidden" />
                    <div className="ml-auto flex gap-3 max-sm:hidden">
                        <Bone className="h-10 w-20" />
                        <Bone className="h-10 w-32" />
                    </div>
                    <Bone className="size-9 shrink-0 sm:hidden" />
                </div>
                <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
                    <div className="grid gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[11rem_minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)]">
                        <div className="flex min-h-0 flex-col gap-2 max-lg:hidden">
                            <Bone className="h-10 w-full shrink-0" />
                            <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden pr-1">
                                {Array.from({ length: THUMBS }, (_, i) => (
                                    <li key={i} data-slot="skeleton-slide">
                                        <Bone className="aspect-video w-full rounded-sm" />
                                    </li>
                                ))}
                            </ol>
                            <Bone className="mx-auto h-8 w-28 shrink-0" />
                        </div>
                        <div className="flex min-h-0 min-w-0 gap-3 lg:h-full">
                            <Bone className="h-[min(560px,100%)] w-[52px] shrink-0 max-lg:hidden" />
                            <div className="flex min-w-0 flex-1 justify-center lg:h-full lg:min-h-0 lg:[container-type:size]">
                                <Bone
                                    slot="skeleton-canvas"
                                    className="aspect-video w-full self-start lg:self-center lg:w-[min(100cqw,calc((100cqh-16px)*16/9+16px))]"
                                />
                            </div>
                        </div>
                        <div className="ds-panel flex min-h-0 flex-col gap-3 rounded-xl p-3 max-lg:hidden">
                            <div className="flex items-center justify-between">
                                <Bone className="h-4 w-24" />
                                <Bone className="size-8" />
                            </div>
                            <div className="flex gap-5 border-b border-hud-rule pb-2">
                                {Array.from({ length: TABS }, (_, i) => (
                                    <Bone key={i} className="size-6" />
                                ))}
                            </div>
                            <Bone className="h-10 w-full" />
                            <Bone className="h-[70px] w-full" />
                        </div>
                    </div>
                    <div className="flex gap-2 overflow-hidden pb-2 lg:hidden">
                        {Array.from({ length: THUMBS }, (_, i) => (
                            <Bone
                                key={i}
                                className="aspect-video w-40 shrink-0 rounded-sm"
                            />
                        ))}
                        <Bone className="size-10 shrink-0 self-center" />
                    </div>
                </div>
            </div>
        </HudPage>
    );
}
