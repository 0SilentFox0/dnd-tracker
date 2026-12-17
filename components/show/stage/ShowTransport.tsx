'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, EyeOff, Square } from 'lucide-react';

import { SHOW_TONE, ShowButton } from './show-ui';

import { HudToggleChip } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { useCoarsePointer,useConfirm } from '@/lib/hooks/common';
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
    size?: 'sm' | 'lg';
}) {
    const t = useTranslations('show');

    const confirm = useConfirm();

    const coarse = useCoarsePointer();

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

    const counter = at >= 0 ? `${at + 1}/${deck?.slides.length}` : '—';

    if (size === 'lg')
        return (
            <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        aria-label={t('transport.prev')}
                        title={t('transport.prev')}
                        disabled={prevDisabled}
                        onClick={() => void control.send({ action: 'prev' })}
                    >
                        <ChevronLeft className="size-4" />
                    </Button>
                    <span className="min-w-12 text-center text-sm text-hud-muted tabular-nums">
                        {counter}
                    </span>
                    <Button
                        size="lg"
                        aria-label={t('transport.next')}
                        title={t('transport.next')}
                        disabled={nextDisabled}
                        onClick={() => void control.send({ action: 'next' })}
                    >
                        {t('transport.nextLabel')}
                        <ChevronRight className="size-4" />
                    </Button>
                    <HudToggleChip
                        active={!!show?.curtain}
                        title={t('transport.curtainTitle')}
                        disabled={control.pending}
                        onClick={() => void control.send({ action: 'curtain' })}
                    >
                        {t('transport.curtain')}
                    </HudToggleChip>
                    <Button
                        variant="destructive"
                        className="ml-auto"
                        disabled={
                            control.pending ||
                            (!running && !show?.battle && !show?.world)
                        }
                        onClick={() => void end()}
                    >
                        {t('transport.end')}
                    </Button>
                </div>
                {!coarse && (
                    <p className="text-xs text-hud-muted">
                        {t.rich('rail.keys', {
                            kbd: (chunks) => <kbd>{chunks}</kbd>,
                        })}
                    </p>
                )}
            </div>
        );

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
                disabled={
                    control.pending ||
                    (!running && !show?.battle && !show?.world)
                }
                onClick={() => void end()}
            >
                <Square className="size-4" />
            </ShowButton>
        </div>
    );
}
