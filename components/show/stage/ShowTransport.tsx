'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, EyeOff, Square } from 'lucide-react';

import { SHOW_TONE, ShowButton } from './show-ui';

import { HUD_FRAME_NEXT, HudButton } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useConfirm } from '@/lib/hooks/common';
import { type ShowControl, useDeck } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import { stepIndex } from '@/lib/utils/show/slide-nav';
import type { ShowState } from '@/types/show';

export function ShowTransport({
    campaignId,
    show,
    control,
    size = 'sm',
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    // lg: console bar with the Next CTA; md: phone bar of 44 px tiles; sm: scenario dock
    size?: 'sm' | 'md' | 'lg';
}) {
    const t = useTranslations('show');

    const confirm = useConfirm();

    const { data: deck } = useDeck(campaignId, show?.deckId ?? null, {
        refetchOnMount: false,
    });

    const running = !!show?.deckId;

    const at =
        deck && show?.slide
            ? deck.slides.findIndex((s) => s.id === show.slide?.id)
            : -1;

    const end = async () => {
        if (
            await confirm({
                title: t('transport.endConfirm.title'),
                description: t('transport.endConfirm.description'),
                confirmLabel: t('transport.endConfirm.confirm'),
                destructive: true,
            })
        )
            void control.send({ action: 'end' });
    };

    const edge = (dir: -1 | 1) =>
        !!deck && at >= 0 && stepIndex(deck.slides, at, dir) === at;

    const prevDisabled = !running || control.pending || edge(-1);

    const nextDisabled = !running || control.pending || edge(1);

    const endDisabled =
        control.pending || (!running && !show?.battle && !show?.world);

    const counter = at >= 0 ? `${at + 1}/${deck?.slides.length}` : '—';

    if (size !== 'sm') {
        const prev = () => void control.send({ action: 'prev' });

        const next = () => void control.send({ action: 'next' });

        return (
            <div className="flex shrink-0 items-center gap-1">
                <HudToolTile
                    variant="compact"
                    icon={ChevronLeft}
                    label={{ name: t('transport.prev'), hotkey: '←' }}
                    state={{ disabled: prevDisabled }}
                    onClick={prev}
                />
                <span className="min-w-12 text-center text-sm text-hud-muted tabular-nums">
                    {counter}
                </span>
                {size === 'lg' ? (
                    <TooltipProvider delayDuration={280}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <HudButton
                                    type="button"
                                    aria-label={t('transport.next')}
                                    aria-keyshortcuts="ArrowRight"
                                    disabled={nextDisabled}
                                    onClick={next}
                                    className={cn(
                                        HUD_FRAME_NEXT,
                                        'hud-sc inline-flex items-center gap-1 px-6 disabled:opacity-50'
                                    )}
                                >
                                    {t('transport.nextLabel')}
                                    <ChevronRight aria-hidden className="size-5" />
                                </HudButton>
                            </TooltipTrigger>
                            <TooltipContent>
                                {t('transport.next')}
                                <kbd className="ml-2 rounded-sm border border-white/25 px-1.5 text-xs">
                                    →
                                </kbd>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                ) : (
                    <HudToolTile
                        variant="compact"
                        icon={ChevronRight}
                        label={{ name: t('transport.next'), hotkey: '→' }}
                        state={{ disabled: nextDisabled }}
                        onClick={next}
                    />
                )}
                <span
                    aria-hidden
                    className="mx-1 h-6 w-px shrink-0 bg-hud-rule"
                />
                <HudToolTile
                    variant="compact"
                    icon={EyeOff}
                    label={{
                        name: t('transport.curtain'),
                        hint: t('transport.curtainTitle'),
                        hotkey: 'B',
                    }}
                    state={{
                        active: !!show?.curtain,
                        disabled: control.pending,
                    }}
                    onClick={() => void control.send({ action: 'curtain' })}
                />
                <HudToolTile
                    variant="compact"
                    icon={Square}
                    label={{ name: t('transport.end') }}
                    state={{ danger: true, disabled: endDisabled }}
                    onClick={() => void end()}
                />
            </div>
        );
    }

    return (
        <div className="flex items-center gap-0.5">
            <ShowButton
                aria-label={t('transport.prev')}
                title={t('transport.prev')}
                disabled={prevDisabled}
                onClick={() => void control.send({ action: 'prev' })}
            >
                <ChevronLeft className="size-4" />
            </ShowButton>
            <span
                className={cn(
                    'min-w-9 text-center text-xs tabular-nums',
                    SHOW_TONE.muted
                )}
            >
                {counter}
            </span>
            <ShowButton
                aria-label={t('transport.next')}
                title={t('transport.next')}
                disabled={nextDisabled}
                onClick={() => void control.send({ action: 'next' })}
            >
                <ChevronRight className="size-4" />
            </ShowButton>
            <ShowButton
                aria-pressed={!!show?.curtain}
                aria-label={t('transport.curtain')}
                title={t('transport.curtainTitle')}
                disabled={control.pending}
                onClick={() => void control.send({ action: 'curtain' })}
            >
                <EyeOff className="size-4" />
            </ShowButton>
            <ShowButton
                tone="danger"
                aria-label={t('transport.end')}
                title={t('transport.end')}
                disabled={endDisabled}
                onClick={() => void end()}
            >
                <Square className="size-4" />
            </ShowButton>
        </div>
    );
}
