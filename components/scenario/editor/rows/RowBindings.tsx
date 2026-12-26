'use client';

import { useTranslations } from 'next-intl';
import { Image as ImageIcon, X } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { BattleChip } from '@/components/scenario/chips/BattleChip';
import { MarkerChip } from '@/components/scenario/chips/MarkerChip';
import { SlideThumb } from '@/components/show/SlideThumb';
import { useDeck } from '@/lib/hooks/show';
import type { ScenarioRow, ScenarioRowSlide } from '@/types/campaign/scenario';

function SlideChip({
    campaignId,
    bound,
    onRemove,
}: {
    campaignId: string;
    bound: ScenarioRowSlide;
    onRemove: () => void;
}) {
    const t = useTranslations('scenario.bindings');

    const { data: deck, isError } = useDeck(campaignId, bound.deckId);

    const slide = deck?.slides.find((s) => s.id === bound.slideId);

    return (
        <span className="sb-chip sb-bind">
            {slide ? (
                <SlideThumb
                    slide={slide}
                    width={36}
                    height={20}
                    className="h-5 w-9 shrink-0 rounded-sm object-cover"
                />
            ) : (
                <ImageIcon className="size-3.5 shrink-0" aria-hidden />
            )}
            <span className="sb-chip-name">
                {slide
                    ? (slide.title ?? deck?.title)
                    : (deck || isError) && t('slideMissing')}
            </span>
            <HudButton
                type="button"
                aria-label={t('unbindSlide')}
                onClick={onRemove}
            >
                <X className="size-3" />
            </HudButton>
        </span>
    );
}

/** What the row already has; new bindings are added in the inspector. */
export function RowBindings({
    campaignId,
    row,
    onUnbind,
}: {
    campaignId: string;
    row: ScenarioRow;
    onUnbind: Record<'slide' | 'battle' | 'marker', () => void>;
}) {
    if (!row.slide && !row.battleId && !row.marker) return null;

    return (
        <div className="sb-bindings">
            {row.slide && (
                <SlideChip
                    campaignId={campaignId}
                    bound={row.slide}
                    onRemove={onUnbind.slide}
                />
            )}
            {row.battleId && (
                <BattleChip
                    campaignId={campaignId}
                    battleId={row.battleId}
                    onRemove={onUnbind.battle}
                />
            )}
            {row.marker && (
                <MarkerChip
                    campaignId={campaignId}
                    marker={row.marker}
                    onRemove={onUnbind.marker}
                />
            )}
        </div>
    );
}
