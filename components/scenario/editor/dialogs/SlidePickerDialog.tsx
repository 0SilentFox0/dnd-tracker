'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Images } from 'lucide-react';

import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useDeck, useDecks } from '@/lib/hooks/show';
import type { ScenarioRowSlide } from '@/types/campaign/scenario';

type Props = {
    campaignId: string;
    pageId: string;
    open: boolean;
    onOpenChange(open: boolean): void;
    onPick(v: ScenarioRowSlide): void;
    title?: string;
};

export function SlidePickerDialog({
    campaignId,
    pageId,
    open,
    onOpenChange,
    onPick,
    title,
}: Props) {
    const t = useTranslations('scenario.slidePicker');

    const query = useDecks(campaignId, { enabled: open });

    const { data: decks = [], isLoading } = query;

    const own = decks.filter((d) => d.scenarioPageId === pageId);

    const others = decks.filter((d) => d.scenarioPageId !== pageId);

    const [chosen, setChosen] = useState<string | null>(null);

    const openDeckId = chosen ?? own[0]?.id ?? null;

    const { data: deck, isLoading: deckLoading } = useDeck(
        campaignId,
        openDeckId
    );

    const deckButton = (d: { id: string; title: string }) => (
        <Button
            key={d.id}
            type="button"
            size="sm"
            variant={d.id === openDeckId ? 'default' : 'outline'}
            onClick={() => setChosen(d.id)}
        >
            {d.title}
        </Button>
    );

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={onOpenChange}
            title={title ?? t('title')}
        >
            {isLoading ? (
                <LoadingState />
            ) : query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : decks.length === 0 ? (
                <EmptyState icon={Images} title={t('empty')} />
            ) : (
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap gap-2">
                        {own.map(deckButton)}
                    </div>
                    {others.length > 0 && (
                        <>
                            <p className="text-sm text-hud-muted">
                                {t('others')}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {others.map(deckButton)}
                            </div>
                        </>
                    )}
                    {deckLoading && <LoadingState count={2} />}
                    {deck && (
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {deck.slides.map((slide, i) => (
                                <HudButton
                                    key={slide.id}
                                    type="button"
                                    aria-label={
                                        slide.title ?? t('slideN', { n: i + 1 })
                                    }
                                    className="overflow-hidden rounded-sm border border-hud-rule"
                                    onClick={() => {
                                        onPick({
                                            deckId: deck.id,
                                            slideId: slide.id,
                                        });
                                        onOpenChange(false);
                                    }}
                                >
                                    <SlideThumb
                                        slide={slide}
                                        width={96}
                                        height={54}
                                        className="aspect-video w-full object-cover"
                                        label
                                    />
                                </HudButton>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </ResponsiveDialog>
    );
}
