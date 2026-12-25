'use client';

import { useTranslations } from 'next-intl';

import { useShowSkeletonViewer } from './show-skeleton-viewer';

import { PlayerViewGuard } from '@/components/common/shell/PlayerViewGuard';
import { Bone, RoutePending } from '@/components/common/skeleton';
import { HUD_FRAME_PANEL } from '@/components/hud/surface';
import { usePlayerView } from '@/lib/hooks/common';
import { useShowHostMode } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

/** Mirrors `ShowPageClient`: players get the bare immersive stage; the DM in host mode gets stage + control bar, plus the rail from xl (the page's `wide`) */
export function ShowStageSkeleton() {
    const t = useTranslations('common.loading');

    const { isDM, campaignId } = useShowSkeletonViewer();

    const { mode } = useShowHostMode();

    const scope =
        isDM && campaignId ? ({ kind: 'show', id: campaignId } as const) : null;

    // same store as the page; the page's consumer, not the fallback, lifts the SSR guard
    const playerView = usePlayerView(scope, { liftGuard: false });

    const hosting = isDM && !playerView.enabled && mode === 'host';

    const stage = (
        <div
            className={cn(
                'relative min-h-0 flex-1 overflow-hidden',
                isDM && 'rounded-lg max-lg:min-h-[50dvh]'
            )}
        >
            <Bone
                slot="skeleton-show-stage"
                className="absolute inset-0 rounded-none"
            />
            <div className="absolute top-3 right-3 flex gap-2">
                <Bone className="size-8" />
                <Bone className="size-8" />
                <Bone className="size-8" />
            </div>
        </div>
    );

    const skeleton = (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('generic')}
            className={cn(
                isDM
                    ? 'grid h-[calc(100dvh-var(--shell-header-h)-var(--rail-bottom-active,0px))] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3 p-3'
                    : 'flex min-h-[calc(100dvh-var(--shell-header-h)-var(--rail-bottom-active,0px))] flex-col',
                // same-unit arbitrary breakpoints keep CSS order (a rem `xl:` sorts after them)
                hosting &&
                    'min-[1280px]:grid-cols-[minmax(0,1fr)_380px] min-[1600px]:grid-cols-[minmax(0,1fr)_420px] min-[2200px]:grid-cols-[minmax(0,1fr)_480px]'
            )}
        >
            <RoutePending />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
                {stage}
                {hosting && (
                    <>
                        <Bone
                            slot="skeleton-show-bar"
                            className="h-12 shrink-0 rounded-none xl:hidden"
                        />
                        <div
                            className={cn(
                                HUD_FRAME_PANEL,
                                'flex h-[7.5rem] shrink-0 items-center gap-3 px-3 max-xl:hidden'
                            )}
                        >
                            <div className="flex min-w-0 flex-1 gap-2 overflow-hidden">
                                {Array.from({ length: 5 }, (_, i) => (
                                    <Bone
                                        key={i}
                                        className="aspect-video h-[4.5rem] shrink-0 rounded-sm"
                                    />
                                ))}
                            </div>
                            <Bone className="h-11 w-48 shrink-0" />
                            <Bone className="h-11 w-36 shrink-0" />
                        </div>
                    </>
                )}
            </div>
            {hosting && (
                <div
                    data-slot="skeleton-show-rail"
                    className={cn(
                        HUD_FRAME_PANEL,
                        'flex min-h-0 flex-col gap-4 p-3 max-xl:hidden'
                    )}
                >
                    <Bone className="h-10 w-full" />
                    <Bone className="aspect-video w-full rounded-sm" />
                    <Bone className="h-4 w-32" />
                    <div className="flex gap-5 border-b border-hud-rule pb-2">
                        <Bone className="h-5 w-20" />
                        <Bone className="h-5 w-14" />
                        <Bone className="h-5 w-16" />
                    </div>
                    <Bone className="h-24 w-full" />
                </div>
            )}
        </div>
    );

    // hard load in P: the server renders the console bones, so hide them until hydration like the page
    return scope ? (
        <PlayerViewGuard scope={scope}>{skeleton}</PlayerViewGuard>
    ) : (
        skeleton
    );
}
