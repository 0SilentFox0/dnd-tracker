'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, EyeOff, Square } from 'lucide-react';

import { SHOW_TONE, ShowButton } from '../show-ui';
import type { TransportActions } from './transport-actions';

import { cn } from '@/lib/utils';
import type { TransportState } from '@/lib/utils/show/transport';

export function DockTransport({
    state: { counter, curtain, disabled },
    actions,
}: {
    state: TransportState;
    actions: TransportActions;
}) {
    const t = useTranslations('show');

    return (
        <div className="flex items-center gap-0.5">
            <ShowButton
                aria-label={t('transport.prev')}
                title={t('transport.prev')}
                disabled={disabled.prev}
                onClick={actions.prev}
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
                disabled={disabled.next}
                onClick={actions.next}
            >
                <ChevronRight className="size-4" />
            </ShowButton>
            <ShowButton
                aria-pressed={curtain}
                aria-label={t('transport.curtain')}
                title={t('transport.curtainTitle')}
                disabled={disabled.curtain}
                onClick={actions.curtain}
            >
                <EyeOff className="size-4" />
            </ShowButton>
            <ShowButton
                tone="danger"
                aria-label={t('transport.end')}
                title={t('transport.end')}
                disabled={disabled.end}
                onClick={actions.end}
            >
                <Square className="size-4" />
            </ShowButton>
        </div>
    );
}
