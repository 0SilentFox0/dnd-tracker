'use client';

import { useTranslations } from 'next-intl';

import './show-console.css';
import { LiveInkBar } from '@/components/show/stage/live/LiveInkBar';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { ShowTransport } from '@/components/show/stage/ShowTransport';
import { Button } from '@/components/ui/button';
import { useCoarsePointer } from '@/lib/hooks/common';
import type { LiveInkBarModel, ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/show';

export function ShowControlBar({
    campaignId,
    show,
    control,
    compact,
    onOpenPanel,
    live,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    compact?: boolean;
    onOpenPanel?: () => void;
    live?: LiveInkBarModel;
}) {
    const t = useTranslations('show');

    const coarse = useCoarsePointer();

    if (compact)
        return (
            <div
                data-show-console
                className="ds-panel sticky bottom-0 z-20 flex items-center justify-between gap-2 border-t border-hud-rule p-2"
            >
                <ShowTransport
                    campaignId={campaignId}
                    show={show}
                    control={control}
                    size={coarse ? 'lg' : 'sm'}
                />
                {live && <LiveInkBar bar={live} />}
                <Button variant="outline" onClick={onOpenPanel}>
                    {t('rail.open')}
                </Button>
            </div>
        );

    return (
        <div data-show-console className="ds-panel space-y-3 rounded-xl p-3">
            <ShowDeckStrip
                campaignId={campaignId}
                show={show}
                control={control}
                orientation="row"
            />
            <ShowTransport
                campaignId={campaignId}
                show={show}
                control={control}
                size="lg"
            />
            {live && <LiveInkBar bar={live} />}
        </div>
    );
}
