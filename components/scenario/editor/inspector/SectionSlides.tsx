'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { SlidePickerDialog } from '../dialogs/SlidePickerDialog';

import { HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { Presence } from '@/components/ui/presence';
import { useDeck } from '@/lib/hooks/show';
import { scrollToRow } from '@/lib/utils/scenario/sections/section-scroll';
import { bindTargetRow } from '@/lib/utils/scenario/structure';
import type {
    ScenarioRowSlide,
    ScenarioSection,
} from '@/types/campaign/scenario';

function Tile({
    campaignId,
    rowId,
    bound,
    index,
}: {
    campaignId: string;
    rowId: string;
    bound: ScenarioRowSlide;
    index: number;
}) {
    const t = useTranslations('scenario');

    // the rows above already load these decks; never refetch just for a thumbnail
    const { data: deck } = useDeck(campaignId, bound.deckId, {
        refetchOnMount: false,
    });

    const slide = deck?.slides.find((s) => s.id === bound.slideId);

    const name =
        slide?.title ??
        (deck && !slide
            ? t('bindings.slideMissing')
            : t('slidePicker.slideN', { n: index + 1 }));

    return (
        <HudButton
            type="button"
            className="sd-attached-item"
            aria-label={name}
            title={name}
            onClick={() => scrollToRow(rowId)}
        >
            {slide && (
                <SlideThumb
                    slide={slide}
                    width={96}
                    height={60}
                    className="size-full object-cover"
                />
            )}
        </HudButton>
    );
}

export function SectionSlides({
    campaignId,
    pageId,
    section,
    rowId,
    onBind,
}: {
    campaignId: string;
    pageId: string;
    section: ScenarioSection;
    rowId: string | null;
    onBind: (rowId: string, slide: ScenarioRowSlide) => void;
}) {
    const t = useTranslations('scenario.bindings');

    const [picking, setPicking] = useState<string | null>(null);

    const target = bindTargetRow(section, rowId, 'slide');

    const bound = section.rows.flatMap((r) =>
        r.slide ? [{ rowId: r.id, slide: r.slide }] : []
    );

    return (
        <div className="sd-attached">
            {bound.map((b, i) => (
                <Tile
                    key={b.rowId}
                    campaignId={campaignId}
                    rowId={b.rowId}
                    bound={b.slide}
                    index={i}
                />
            ))}
            <HudButton
                type="button"
                className="sd-attached-item sd-attached-add"
                aria-label={t('bindSlide')}
                disabled={!target}
                onClick={() => setPicking(target ?? null)}
            >
                <Plus className="size-4" aria-hidden />
            </HudButton>
            <Presence show={!!picking}>
                {(open) => (
                    <SlidePickerDialog
                        campaignId={campaignId}
                        pageId={pageId}
                        open={open}
                        onOpenChange={(v) => !v && setPicking(null)}
                        onPick={(slide) =>
                            picking && onBind(picking, slide)
                        }
                    />
                )}
            </Presence>
        </div>
    );
}
