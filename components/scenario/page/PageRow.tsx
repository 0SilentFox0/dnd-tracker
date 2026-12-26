'use client';

import type { MouseEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';

import { RowPlayControls } from '../play/RowPlayControls';
import { ScenarioRichText } from './ScenarioRichText';

import { HudButton } from '@/components/hud';
import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { cn } from '@/lib/utils';
import { isDocEmpty } from '@/lib/utils/scenario/doc';
import { rowSlideState } from '@/lib/utils/scenario/play';
import type { ScenarioRow } from '@/types/campaign/scenario';

export function PageRow({
    campaignId,
    row,
    play,
    notes,
    tour,
}: {
    campaignId: string;
    row: ScenarioRow;
    play?: ScenarioPlay;
    notes: { closed: boolean; onToggle: () => void };
    tour: { bindings: boolean; notes: boolean };
}) {
    const t = useTranslations('scenario.page');

    const td = useTranslations('scenarioDesk');

    const labels = { readAloud: td('readAloud'), secret: td('secret.hint') };

    const slide = play ? rowSlideState(row, play.lookup) : null;

    const ready = slide?.kind === 'ready';

    const current = slide?.kind === 'ready' && slide.current;

    const hasNotes = !isDocEmpty(row.notes);

    const showSlide = (e: MouseEvent) => {
        if ((e.target as HTMLElement).closest('a, button')) return;

        window.getSelection()?.removeAllRanges();
        play?.showSlide(row);
    };

    return (
        <div
            id={`row-${row.id}`}
            className={cn(
                'row',
                ready && 'is-slide',
                current && 'is-current sd-current'
            )}
            title={ready ? t('doubleClickSlide') : undefined}
            onDoubleClick={ready ? showSlide : undefined}
        >
            <div className="story">
                {play && (
                    <RowPlayControls
                        campaignId={campaignId}
                        row={row}
                        play={play}
                        data-tour={
                            tour.bindings ? 'scenario.bindings' : undefined
                        }
                    />
                )}
                <ScenarioRichText
                    doc={row.story}
                    campaignId={campaignId}
                    linkMentions
                    ornate
                    labels={labels}
                />
            </div>
            {hasNotes && (
                <HudButton
                    type="button"
                    className="sb-notes-toggle sans"
                    aria-expanded={!notes.closed}
                    aria-controls={`notes-${row.id}`}
                    onClick={notes.onToggle}
                >
                    <ChevronDown className="size-4" aria-hidden />
                    {td('reader.notes')}
                </HudButton>
            )}
            <div
                id={`notes-${row.id}`}
                className="notes"
                data-collapsed={notes.closed || undefined}
                data-tour={tour.notes ? 'scenario.notes' : undefined}
            >
                {hasNotes && (
                    <ScenarioRichText
                        doc={row.notes}
                        campaignId={campaignId}
                        linkMentions
                        ornate
                        labels={labels}
                    />
                )}
            </div>
        </div>
    );
}
