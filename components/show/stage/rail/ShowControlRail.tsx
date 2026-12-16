'use client';

import { useTranslations } from 'next-intl';

import { ShowNowCard } from './ShowNowCard';

import './show-console.css';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { ShowWorldControls } from '@/components/show/world/ShowWorldControls';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { Disclosure } from '@/components/ui/disclosure';
import { type ShowControl, useDeck } from '@/lib/hooks/show';
import type { ShowState } from '@/types/show';

export function ShowControlRail({
    campaignId,
    show,
    control,
    layout,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    layout: 'rail' | 'sheet';
}) {
    const t = useTranslations('show');

    const { data: deck } = useDeck(campaignId, show?.deckId ?? null);

    return (
        <div className="min-w-0 space-y-4">
            <ShowNowCard show={show} deck={deck ?? null} />
            {(layout === 'sheet' || !show?.deckId) && (
                <ShowDeckStrip
                    campaignId={campaignId}
                    show={show}
                    control={control}
                    orientation={layout === 'sheet' ? 'grid' : 'row'}
                />
            )}
            <Disclosure summary={t('rail.world')} defaultOpen={!!show?.world}>
                <ShowWorldControls
                    campaignId={campaignId}
                    show={show}
                    control={control}
                />
            </Disclosure>
            <Disclosure summary={t('rail.sounds')}>
                <SoundboardPanel campaignId={campaignId} collapsible={false} />
            </Disclosure>
        </div>
    );
}
