'use client';

import { useTranslations } from 'next-intl';

import { ConsoleTransport } from './transport/ConsoleTransport';
import { DockTransport } from './transport/DockTransport';
import type { TransportActions } from './transport/transport-actions';

import { useConfirm } from '@/lib/hooks/common';
import { type ShowControl, useDeck } from '@/lib/hooks/show';
import { transportState } from '@/lib/utils/show/transport';
import type { ShowState } from '@/types/media/show';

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

    const state = transportState(show, deck, control.pending);

    const actions: TransportActions = {
        prev: () => void control.send({ action: 'prev' }),
        next: () => void control.send({ action: 'next' }),
        curtain: () => void control.send({ action: 'curtain' }),
        end: () => void end(),
    };

    return size === 'sm' ? (
        <DockTransport state={state} actions={actions} />
    ) : (
        <ConsoleTransport state={state} actions={actions} cta={size === 'lg'} />
    );
}
