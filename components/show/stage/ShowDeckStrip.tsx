'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, EyeOff, Lock, Music, Star, X } from 'lucide-react';

import { SHOW_TONE, ShowButton } from './show-ui';

import { HUD_FRAME_LIT, HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SelectField } from '@/components/ui/select-field';
import { type ShowControl, useDeck, useDecks } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { ShowState, SlideDeckSummary } from '@/types/show';

const SELECT =
    'h-7 min-w-0 max-w-56 rounded-sm border-0 bg-transparent px-1 py-0 text-xs opacity-75 shadow-none hover:opacity-100 data-[size=default]:h-7 dark:bg-transparent dark:hover:bg-transparent';

const inScene = (sceneId?: string) => (d: SlideDeckSummary) =>
    !!sceneId && d.scenarioPageId === sceneId;

const deckGroups = (
    labels: { own: string; other: string },
    decks: SlideDeckSummary[],
    sceneId?: string
) => {
    const option = (d: SlideDeckSummary) => ({
        value: d.id,
        label: `${d.title} (${d.slideCount})`,
    });

    const own = decks.filter(inScene(sceneId));

    const rest = decks.filter((d) => !inScene(sceneId)(d));

    if (own.length === 0) return { options: rest.map(option) };

    return {
        groups: [
            { label: labels.own, options: own.map(option) },
            ...(rest.length > 0
                ? [
                      {
                          label: labels.other,
                          options: rest.map(option),
                      },
                  ]
                : []),
        ],
    };
};

type DeckOption = { value: string; label: string };

function DeckMenu({
    label,
    title,
    value,
    groups,
    onPick,
}: {
    label: string;
    title: string;
    value: string | null;
    groups: ReturnType<typeof deckGroups>;
    onPick(id: string): void;
}) {
    const sections: { label?: string; options: DeckOption[] }[] =
        'groups' in groups && groups.groups
            ? groups.groups
            : [{ options: groups.options ?? [] }];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={label}
                className="flex h-8 max-w-full min-w-0 items-center gap-1 rounded-sm px-1 text-hud-text hover:bg-hud-panel-2"
            >
                <span className="hud-label min-w-0 truncate">{title}</span>
                <ChevronDown aria-hidden className="size-4 shrink-0" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="max-h-80 min-w-56 overflow-y-auto"
            >
                <DropdownMenuRadioGroup
                    value={value ?? ''}
                    onValueChange={onPick}
                >
                    {sections.map((section, i) => (
                        <div key={section.label ?? i}>
                            {i > 0 && <DropdownMenuSeparator />}
                            {section.label && (
                                <DropdownMenuLabel>
                                    {section.label}
                                </DropdownMenuLabel>
                            )}
                            {section.options.map((o) => (
                                <DropdownMenuRadioItem
                                    key={o.value}
                                    value={o.value}
                                >
                                    {o.label}
                                </DropdownMenuRadioItem>
                            ))}
                        </div>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function ShowDeckStrip({
    campaignId,
    show,
    control,
    sceneId,
    orientation = 'row',
    contained = false,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    sceneId?: string;
    orientation?: 'row' | 'grid';
    // keep the current slide in view by scrolling the list only, never its ancestors
    contained?: boolean;
}) {
    const t = useTranslations('show');

    const { data: decks } = useDecks(campaignId, { refetchOnMount: false });

    const deckId = show?.deckId ?? decks?.find(inScene(sceneId))?.id ?? null;

    const { data: deck } = useDeck(campaignId, deckId, {
        refetchOnMount: false,
    });

    const currentRef = useRef<HTMLLIElement>(null);

    const currentId = show?.slide?.id;

    const grid = orientation === 'grid';

    useEffect(() => {
        const item = currentRef.current;

        const list = item?.parentElement;

        if (!item || !list) return;

        if (!contained) {
            item.scrollIntoView?.({
                inline: grid ? 'nearest' : 'center',
                block: 'nearest',
            });

            return;
        }

        const a = item.getBoundingClientRect();

        const b = list.getBoundingClientRect();

        if (a.top < b.top) list.scrollTop -= b.top - a.top;
        else if (a.bottom > b.bottom) list.scrollTop += a.bottom - b.bottom;
    }, [currentId, deck, grid, contained]);

    const cover = show?.cover;

    const groups = deckGroups(
        { own: t('deckStrip.thisScene'), other: t('deckStrip.otherDecks') },
        decks ?? [],
        sceneId
    );

    const open = (id: string) =>
        void control.send({ action: 'open', deckId: id });

    const coverChip = cover && (
        <span
            className={cn('flex items-center gap-1 text-xs', SHOW_TONE.muted)}
            title={t('deckStrip.coverTitle', {
                title: cover.slide.title ?? t('deckStrip.untitledLower'),
            })}
        >
            <Star className="size-3 fill-current" />
            <SlideThumb
                slide={cover.slide}
                alt={t('deckStrip.cover')}
                width={64}
                height={36}
                className="h-[18px] w-8 rounded-sm object-cover"
            />
            <ShowButton
                aria-label={t('deckStrip.clearCover')}
                className="h-6 min-w-6 px-1"
                onClick={() => void control.send({ action: 'clearCover' })}
            >
                <X className="size-3" />
            </ShowButton>
        </span>
    );

    return (
        <div
            className={cn(
                'min-w-0',
                grid
                    ? 'space-y-2'
                    : 'flex flex-col gap-1 min-[1600px]:flex-row min-[1600px]:items-center min-[1600px]:gap-3'
            )}
        >
            {grid ? (
                <div className="flex items-center gap-2">
                    <SelectField
                        aria-label={t('deckStrip.deck')}
                        value={deckId ?? ''}
                        onValueChange={(id) => id && open(id)}
                        placeholder={t('deckStrip.chooseDeck')}
                        {...groups}
                        triggerClassName={SELECT}
                    />
                    {coverChip && <span className="ml-auto">{coverChip}</span>}
                </div>
            ) : (
                <div className="flex shrink-0 items-center gap-2 min-[1600px]:w-40 min-[1600px]:flex-col min-[1600px]:items-start min-[1600px]:gap-1">
                    <DeckMenu
                        label={t('deckStrip.deck')}
                        title={deck?.title ?? t('deckStrip.chooseDeck')}
                        value={deckId}
                        groups={groups}
                        onPick={open}
                    />
                    {coverChip}
                </div>
            )}
            {deck && (
                <ol
                    className={
                        grid
                            ? 'grid grid-cols-3 gap-2'
                            : 'flex min-w-0 flex-1 gap-2 overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-16px),transparent)] px-2 py-1'
                    }
                >
                    {deck.slides.map((slide, i) => {
                        const current =
                            show?.deckId === deck.id && slide.id === currentId;

                        const isCover =
                            cover?.deckId === deck.id &&
                            cover.slide.id === slide.id;

                        return (
                            <li
                                key={slide.id}
                                ref={current ? currentRef : undefined}
                                className={cn(
                                    'group relative',
                                    grid
                                        ? 'w-full'
                                        : 'aspect-video h-14 shrink-0 min-[1600px]:h-20'
                                )}
                            >
                                <HudButton
                                    type="button"
                                    aria-current={current || undefined}
                                    aria-label={
                                        slide.title
                                            ? t('deckStrip.slideTitled', {
                                                  index: i + 1,
                                                  title: slide.title,
                                              })
                                            : t('slide', { index: i + 1 })
                                    }
                                    onClick={(e) => {
                                        // the second click of a double click would only 409
                                        if (e.detail > 1) return;

                                        void control.send({
                                            action: 'open',
                                            deckId: deck.id,
                                            slideId: slide.id,
                                        });
                                    }}
                                    title={slide.title}
                                    className={cn(
                                        'block overflow-hidden p-1 transition',
                                        grid
                                            ? 'relative w-full'
                                            : 'absolute inset-0',
                                        current
                                            ? HUD_FRAME_LIT
                                            : 'opacity-60 hover:opacity-100'
                                    )}
                                >
                                    <SlideThumb
                                        slide={slide}
                                        width={160}
                                        height={90}
                                        className={cn(
                                            'rounded-sm object-cover',
                                            grid
                                                ? 'aspect-video h-auto w-full'
                                                : 'size-full',
                                            slide.hidden && 'opacity-50'
                                        )}
                                        label
                                        layers={{ fit: 'cover' }}
                                    />
                                    <span className="absolute inset-x-1 bottom-1 truncate bg-[color-mix(in_srgb,var(--palette-art-shadow)_80%,transparent)] px-1.5 py-0.5 text-xs text-[var(--stage-ink,var(--color-hud-bone))] opacity-0 transition group-hover:opacity-100">
                                        {i + 1}.{' '}
                                        {slide.title ?? t('deckStrip.untitled')}
                                    </span>
                                </HudButton>
                                <span
                                    data-slide-number
                                    className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 rounded-sm bg-black/60 px-1 text-xs text-white tabular-nums group-hover:opacity-0"
                                >
                                    {i + 1}
                                    {slide.hidden && (
                                        <EyeOff
                                            role="img"
                                            aria-label={t('hiddenMark')}
                                            className="size-3"
                                        />
                                    )}
                                </span>
                                {slide.audience && (
                                    <Lock
                                        aria-label={t('deckStrip.audience', {
                                            count: slide.audience.length,
                                        })}
                                        className="absolute right-2 bottom-2 size-3 text-hud-bone drop-shadow"
                                    />
                                )}
                                {slide.trackId && (
                                    <Music
                                        aria-label={t('deckStrip.hasTrack')}
                                        className="absolute top-2 right-2 size-3 text-hud-bone drop-shadow"
                                    />
                                )}
                                {!slide.audience && (
                                    <HudButton
                                        type="button"
                                        aria-pressed={isCover}
                                        aria-label={
                                            isCover
                                                ? t('deckStrip.isCover')
                                                : t('deckStrip.makeCover')
                                        }
                                        title={
                                            isCover
                                                ? t('deckStrip.isCover')
                                                : t('deckStrip.makeCover')
                                        }
                                        onClick={() =>
                                            void control.send(
                                                isCover
                                                    ? { action: 'clearCover' }
                                                    : {
                                                          action: 'setCover',
                                                          deckId: deck.id,
                                                          slideId: slide.id,
                                                      }
                                            )
                                        }
                                        className={cn(
                                            'absolute top-1.5 left-1.5 rounded-sm p-0.5 text-hud-accent-fg drop-shadow transition',
                                            !isCover &&
                                                'opacity-40 group-hover:opacity-100 focus-visible:opacity-100'
                                        )}
                                    >
                                        <Star
                                            className={cn(
                                                'size-3',
                                                isCover && 'fill-current'
                                            )}
                                        />
                                    </HudButton>
                                )}
                            </li>
                        );
                    })}
                </ol>
            )}
        </div>
    );
}
