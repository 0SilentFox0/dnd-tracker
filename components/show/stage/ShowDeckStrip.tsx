'use client';

import { useTranslations } from 'next-intl';

import { deckGroups, inScene } from './strip/deck-groups';
import { DeckMenu } from './strip/DeckMenu';
import { CoverChip } from './strip/ShowCover';
import { StripSlides } from './strip/StripSlides';

import { SelectField } from '@/components/ui/select-field';
import { type ShowControl, useDeck, useDecks } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { ShowState } from '@/types/media/show';

const SELECT =
    'h-7 min-w-0 max-w-56 rounded-sm border-0 bg-transparent px-1 py-0 text-xs opacity-75 shadow-none hover:opacity-100 data-[size=default]:h-7 dark:bg-transparent dark:hover:bg-transparent';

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
    contained?: boolean;
}) {
    const t = useTranslations('show');

    const { data: decks } = useDecks(campaignId, { refetchOnMount: false });

    const deckId = show?.deckId ?? decks?.find(inScene(sceneId))?.id ?? null;

    const { data: deck } = useDeck(campaignId, deckId, {
        refetchOnMount: false,
    });

    const grid = orientation === 'grid';

    const groups = deckGroups(
        { own: t('deckStrip.thisScene'), other: t('deckStrip.otherDecks') },
        decks ?? [],
        sceneId
    );

    const open = (id: string) =>
        void control.send({ action: 'open', deckId: id });

    const coverChip = show?.cover && (
        <CoverChip
            cover={show.cover}
            onClear={() => void control.send({ action: 'clearCover' })}
        />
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
                <StripSlides
                    deck={deck}
                    show={show}
                    control={control}
                    grid={grid}
                    contained={contained}
                />
            )}
        </div>
    );
}
