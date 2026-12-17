'use client';

import { useTranslations } from 'next-intl';
import { Lock, Music, Type } from 'lucide-react';

import { HudPill } from '@/components/hud/page';
import { SlideThumb } from '@/components/show/SlideThumb';
import { Disclosure } from '@/components/ui/disclosure';
import { nextVisibleSlide } from '@/lib/utils/show/slide-nav';
import { slideTextLead } from '@/lib/utils/show/slide-text';
import type { ShowState, SlideDeck } from '@/types/show';
import type { SlideLayer } from '@/types/show-layers';

export function ShowNowCard({
    show,
    deck,
    layers,
}: {
    show: ShowState | null;
    deck: SlideDeck | null;
    layers?: SlideLayer[];
}) {
    const t = useTranslations('show');

    const slide = show?.slide ?? null;

    const at =
        deck && slide ? deck.slides.findIndex((s) => s.id === slide.id) : -1;

    const current = at >= 0 ? deck?.slides[at] : undefined;

    const following =
        at >= 0 && deck ? nextVisibleSlide(deck.slides, at) : undefined;

    const lead = slide && !slide.imageUrl ? slideTextLead(slide.text) : '';

    if (!show?.deckId || !slide)
        return <p className="text-sm text-hud-muted">{t('rail.noDeck')}</p>;

    return (
        <section className="min-w-0 space-y-2">
            <header className="flex items-baseline justify-between gap-2">
                <span className="hud-label">{t('rail.now')}</span>
                <span className="min-w-0 truncate text-xs text-hud-muted">
                    {show.deckTitle}
                    {at >= 0 && deck
                        ? ` · ${at + 1}/${deck.slides.length}`
                        : ''}
                </span>
            </header>
            {/* short viewports: thumb beside the title so the layer list keeps its rows */}
            <div className="space-y-2 [@media(max-height:900px)]:flex [@media(max-height:900px)]:items-start [@media(max-height:900px)]:gap-3 [@media(max-height:900px)]:space-y-0">
                <div className="w-full shrink-0 [@media(max-height:900px)]:w-36">
                    {slide.imageUrl ? (
                        <SlideThumb
                            slide={slide}
                            alt={slide.title ?? ''}
                            width={384}
                            height={216}
                            className="aspect-video w-full rounded-lg border border-hud-rule bg-black object-cover"
                            label
                            layers={{
                                fit: slide.fit ?? 'contain',
                                resolved: layers ?? [],
                            }}
                        />
                    ) : (
                        <div
                            data-testid="now-text-slide"
                            className="flex aspect-video w-full min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-hud-rule bg-[var(--palette-art-shadow)] px-2 text-center"
                        >
                            <Type
                                aria-hidden
                                className="size-4 shrink-0 text-hud-muted"
                            />
                            {slide.title && (
                                <p className="line-clamp-2 w-full min-w-0 text-sm font-semibold break-words text-hud-ink [@media(max-height:900px)]:line-clamp-1">
                                    {slide.title}
                                </p>
                            )}
                            {lead && (
                                <p className="line-clamp-2 w-full min-w-0 text-xs break-words text-hud-muted [@media(max-height:900px)]:line-clamp-1">
                                    {lead}
                                </p>
                            )}
                        </div>
                    )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                    {slide.imageUrl && slide.title && (
                        <p className="truncate text-sm font-semibold text-hud-ink">
                            {slide.title}
                        </p>
                    )}
                    <div className="flex flex-wrap gap-1">
                        {slide.audience && slide.audience.length > 0 && (
                            <HudPill icon={<Lock />}>
                                {slide.audience.length}
                            </HudPill>
                        )}
                        {slide.trackId && (
                            <HudPill icon={<Music />}>
                                <span className="sr-only">
                                    {t('deckStrip.hasTrack')}
                                </span>
                            </HudPill>
                        )}
                        {current?.hidden && (
                            <HudPill tone="meta">{t('rail.hidden')}</HudPill>
                        )}
                        {show.curtain && (
                            <HudPill tone="accent">
                                {t('transport.curtain')}
                            </HudPill>
                        )}
                    </div>
                    {slide.caption && (
                        <p className="line-clamp-2 text-xs text-hud-muted">
                            {slide.caption}
                        </p>
                    )}
                </div>
            </div>
            {current?.notes && (
                <Disclosure
                    defaultOpen
                    summary={
                        <span className="hud-label">{t('rail.notes')}</span>
                    }
                    triggerClassName="py-1"
                >
                    <p className="pb-2 text-sm whitespace-pre-wrap text-hud-ink">
                        {current.notes}
                    </p>
                </Disclosure>
            )}
            <div className="flex items-center gap-2">
                <span className="hud-label">{t('rail.next')}</span>
                {show.nextImageUrl ? (
                    <SlideThumb
                        slide={{ imageUrl: show.nextImageUrl }}
                        width={96}
                        height={54}
                        className="aspect-video h-9 rounded-sm border border-hud-rule object-cover"
                    />
                ) : (
                    <span className="min-w-0 truncate text-xs text-hud-muted">
                        {following?.title ?? '—'}
                    </span>
                )}
            </div>
        </section>
    );
}
